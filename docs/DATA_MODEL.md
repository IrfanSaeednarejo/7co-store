# Data model

## Phase 8 read models and indexes

No stock balance is persisted for search or reports. Inventory list/summary compute available units from `inventory.physicalStock - inventory.reservedStock` in MongoDB. Reconciliation joins active InventoryReservation rows by indexed `productId`, compares their summed quantity to the Product reserved balance, and separately lists unresolved legacy orders. All views are read-only.

Product text search now indexes name, SKU, descriptions and existing specification values with SKU/name weights. A separate `{status,name,_id}` index supports exact-name matching. `OrderRequest` gains `{status,reservationManaged,submittedAt,_id}` for the confirmed-order preparation join. The existing unique `Shipment.orderId` and reservation `{productId,status,createdAt}` indexes support the joins. A production text-index replacement must be reviewed and rehearsed in Phase 9; an existing MongoDB collection permits only one text index.

Order status history and Shipment event timestamps gain reporting indexes; Shipment `updatedAt` plus `_id` supports stable queue sorting. Phase 9 should review index size and actual explain plans on production-like data before rollout.

Reporting reads immutable `subtotalPaisa`, `deliveryFeePaisa`, and `totalPaisa` snapshots. Missing historical delivery fees remain unknown. No revenue or payment model is introduced.

## Phase 7 shipment and return records
`Shipment` has a unique `orderId`, status (`preparing`, `dispatched`, `in-transit`, `delivered`, `delivery-failed`, `returned`, or cancellation of preparation), courier/manual method and details, timestamps, revision, attributed mutation events and embedded inspected return receipts. Courier and tracking details are recorded at preparation; manual delivery has its own details. Internal notes and failure reasons are staff-only. One shipment covers all immutable order item snapshots.

Reservations gain `consumed` status, consumption timestamp and unique line mutation identity. Active allocations alone contribute to Product reserved stock. Dispatch movements link the order reference and reservation; return movements also link the inspected receipt ID. A return receipt records mutation identity, reason, actor, time and per-item received, sellable, unsellable and inspection outcome. Cumulative received units cannot exceed the immutable dispatched quantity. Product stock remains authoritative; every movement keeps before/after physical and reserved balances plus inventory revision.

Shipment states and allowed transitions: `confirmed order → preparing → dispatched`; dispatched can become `in-transit`, `delivered`, or `delivery-failed`; in-transit can become delivered or delivery-failed; delivery-failed can return to in-transit only before any return receipt. Full inspected return becomes `returned`; partial returns retain the current delivery outcome. Delivery fulfills the order. Pre-dispatch cancellation closes preparation; post-dispatch cancellation is rejected. Legacy orders lack reservations and shipments and are never automatically migrated.

## Phase 6 allocation model
`InventoryReservation` records one unique `(orderId, productId)` allocation with SKU snapshot, positive safe-integer quantity, active or released state, creation and optional release timestamps/reason and mutation IDs. The Product document remains the balance authority; the sum of active reservations must match `inventory.reservedStock`. Checkout and cancellation check this accounting relation and reject discrepancies for staff investigation. There is no automatic expiration or Phase 6 consumed state. The model and indexes support a future Phase 7 consumption transition.

New `OrderRequest` documents set immutable `reservationManaged: true`; its absence classifies historical orders as legacy. Historical orders receive no inferred reservation. Inventory movements of type `reservation` increase only reserved units; `release` decreases only reserved units. Each line has its own stable operation ID, order reference, reservation ID, actor/source, before/after balances and resulting revision. Physical units do not change in Phase 6 allocation or cancellation.

MongoDB collections use Mongoose schemas with timestamps, strict field allowlists, and Zod validation at request boundaries. Money is represented in integer paisa (`pricePaisa`); every current record uses `currency: "PKR"`. Phase 4 inventory rules are approved in D-011; Phase 6 order allocation is approved in D-013; shipment integration remains Phase 7 work.

## Product
- Phase 4 authority: `inventory.physicalStock`, `inventory.reservedStock`, `inventory.revision`, `inventory.reconciledAt`, and `inventory.lastAdjustmentAt` live on Product. Available stock is derived as physical minus reserved; it is never stored separately. Both balances must be safe nonnegative integers and reserved cannot exceed physical. New and legacy records without a verified opening event are unavailable through public catalog and checkout.
- Legacy `inventory.quantity` is retained read-only as a reconciliation candidate. It is never the available balance. Staff must count physical units and explicitly confirm an opening event; no production migration or automatic backfill ran in Phase 4.
- `InventoryMovement` stores one immutable event per unique mutation ID, including product/SKU, operation type, previous/resulting balances, delta, reason, actor, timestamp and resulting revision. A partial unique index permits only one opening event per product. A product and its movement are written in one MongoDB transaction.
- Product editing no longer accepts inventory in the shared mutation contract. SKU changes after reconciliation are rejected. Archiving with reserved units is rejected. Phase 6 owns reservation mutations; dispatch consumption remains Phase 7 work.
- `_id`, `name`, unique `slug`, unique `sku`, `shortDescription`, `description`.
- `pricePaisa` (nonnegative safe integer), `currency` (`PKR`), `brandId`, `categoryIds[]`, optional `featuredRank` for curated home ordering.
- `specifications[]`: `{ name, value }`.
- `images[]`: `{ publicId, secureUrl, alt, position, width, height }`; Cloudinary `publicId` is the removal/transform source of truth.
- `inventory`: authoritative `physicalStock`, `reservedStock`, `revision`, `reconciledAt`, `lastAdjustmentAt`; legacy `quantity` and `trackQuantity` remain read-only reconciliation context.
- `status`: `draft | active | archived`; `createdAt`, `updatedAt`.
- Indexes: unique `slug`, unique `sku`, text search over name/description, and query indexes for status/brand/category/price/featured rank.

## Category and Brand
- Shared shape: `_id`, `name`, unique `slug`, optional `description`, `status`, `sortOrder`, timestamps.
- Indexes: unique `slug`; sort/status index for active storefront filters.
- Products reference a brand and one or more categories. Deletion behavior when products refer to a record needs confirmation; recommend archive or reject while referenced.

## OrderRequest
- Phase 5 new records snapshot `subtotalPaisa`, `deliveryFeePaisa`, `totalPaisa`, `deliveryPolicyRevision`, and `taxInclusive` as immutable fields. `totalPaisa` is the accepted subtotal plus one delivery fee. Legacy records may have no delivery fields: their original `totalPaisa` is merchandise only and the missing fee is displayed as unknown, never zero or recalculated.
- A unique UUID idempotency key and matching payload digest allow identical retries to retrieve the original reference. These fields are private.
- `_id`, high-entropy unique `reference`, `status`, `currency: "PKR"`.
- `customer`: `fullName`, `email`, `phone`.
- `delivery`: `addressLine1`, optional `addressLine2`, `city`, optional `region`, optional `postalCode`; country and requiredness need confirmation.
- `items[]`: product reference plus immutable `name`, `sku`, unit `pricePaisa`, `quantity`, and image URL snapshot.
- `subtotalPaisa`, `totalPaisa`, and `customerNote`. Private appended `staffNotes[]` hold a mutation ID, note, actor ID and name snapshot, and time. Private `statusHistory[]` holds the same attribution plus previous status, next status, and optional reason.
- Timestamps: `submittedAt`, `updatedAt`.
- Proposed statuses: `new → reviewed → confirmed → fulfilled`; allow cancellation before fulfillment. Confirm meanings and transitions at Gate 1.
- Indexes: unique `reference`; `{status, submittedAt desc}`; `submittedAt desc`.
- No payment details are stored. The server loads current product prices and availability when creating the request; client-supplied totals are ignored.
- The requested items and pricing are saved as submitted snapshots. Phase 6 submission reserves but does not decrement physical stock.

## DeliveryPolicy and DeliveryPolicyChange
- A single `DeliveryPolicy` document with `_id: default` holds the authoritative fee in safe integer paisa, PKR currency, Pakistan supported country, tax-inclusive flag, positive revision, update date and staff attribution. Missing or invalid configuration blocks new checkout; zero is valid only when explicitly saved.
- Protected initialization inserts the approved 25,000-paisa default only if absent. Policy updates require the current revision. Each operation creates a unique mutation-ID `DeliveryPolicyChange` with reason, actor, previous/resulting fee, revision, time and request digest in the same MongoDB transaction. The audit collection is append-only through the application model.

## AdminUser and AdminSession
- `AdminUser`: normalized unique `email`, `displayName`, private scrypt `passwordHash`, `role: admin`, `active`, timestamps.
- `AdminSession`: HMAC of the opaque token, `adminId`, absolute `expiresAt`, `idleExpiresAt`, timestamps. Idle expiry has a TTL index. The API checks both deadlines and account activity.
- `AdminLoginAttempt`: private HMAC key for the normalized email and rate-limit window, attempt count, and expiry with a TTL index.

## Relationships and deletion
Products reference one Brand and multiple Categories; OrderRequest items retain a snapshot and do not depend on current Product fields to display. Prefer soft archive for catalog entities. Confirm whether staff may delete drafts or only archive them.

## Deferred collections
No Customer, Payment, Review, or Wishlist collection is in scope.
# Phase 9 reconciliation diagnostics

The read-only staff reconciliation response also identifies invalid reconciled balances, active allocations whose product or order is missing, and duplicate `(orderId, productId)` reservation groups. Counts cover the full matching collection and each example list is bounded to 100. No stock balance or allocation is changed. Released and consumed reservations remain excluded from active allocation sums. The unique reservation pair index is the write-time guard; duplicate diagnostics detect historical or index-damaged records. The Product text-index replacement is rehearsed only in an isolated replica set; see `docs/PHASE9_READINESS.md`.
