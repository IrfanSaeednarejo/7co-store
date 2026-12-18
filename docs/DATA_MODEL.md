# Data model

MongoDB collections use Mongoose schemas with timestamps, strict field allowlists, and Zod validation at request boundaries. Money is represented in integer paisa (`pricePaisa`); every current record uses `currency: "PKR"`. The inventory behavior and proposed order statuses are called out for Gate 1 confirmation.

## Product
- `_id`, `name`, unique `slug`, unique `sku`, `shortDescription`, `description`.
- `pricePaisa` (nonnegative safe integer), `currency` (`PKR`), `brandId`, `categoryIds[]`, optional `featuredRank` for curated home ordering.
- `specifications[]`: `{ name, value }`.
- `images[]`: `{ publicId, secureUrl, alt, position, width, height }`; Cloudinary `publicId` is the removal/transform source of truth.
- `inventory`: proposed `{ quantity, trackQuantity }`; behavior when quantity changes needs confirmation.
- `status`: `draft | active | archived`; `createdAt`, `updatedAt`.
- Indexes: unique `slug`, unique `sku`, text search over name/description, and query indexes for status/brand/category/price/featured rank.

## Category and Brand
- Shared shape: `_id`, `name`, unique `slug`, optional `description`, `status`, `sortOrder`, timestamps.
- Indexes: unique `slug`; sort/status index for active storefront filters.
- Products reference a brand and one or more categories. Deletion behavior when products refer to a record needs confirmation; recommend archive or reject while referenced.

## OrderRequest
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
- The requested items and merchandise subtotal are saved as submitted snapshots. Submission does not reserve or decrement stock. Staff confirm shipping, taxes and availability during manual follow-up.

## AdminUser and AdminSession
- `AdminUser`: normalized unique `email`, `displayName`, private scrypt `passwordHash`, `role: admin`, `active`, timestamps.
- `AdminSession`: HMAC of the opaque token, `adminId`, absolute `expiresAt`, `idleExpiresAt`, timestamps. Idle expiry has a TTL index. The API checks both deadlines and account activity.
- `AdminLoginAttempt`: private HMAC key for the normalized email and rate-limit window, attempt count, and expiry with a TTL index.

## Relationships and deletion
Products reference one Brand and multiple Categories; OrderRequest items retain a snapshot and do not depend on current Product fields to display. Prefer soft archive for catalog entities. Confirm whether staff may delete drafts or only archive them.

## Deferred collections
No Customer, Payment, Review, or Wishlist collection is in scope.
