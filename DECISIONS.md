# Decision log

## Accepted context

### D-015: Phase 8 workflow optimization
- Status: Owner approved Phase 8 implementation and delegated reasonable defaults through Phase 9; no deployment or production reconciliation is authorized in Phase 8.
- Comparison stores at most three public product slugs in local browser storage and refreshes current public details. Missing specifications remain explicitly unspecified.
- Cart batch verification is advisory and bounded to 20 products per request. Checkout remains the sole authoritative pricing and reservation transaction.
- Inventory listing and summary calculate derived availability in MongoDB. Reconciliation reporting is read-only; staff investigate differences and historical commitments without inferred or automatic stock changes.
- Operational reports use accepted order snapshots and recorded events, with Pakistan calendar date filters. Requested value is never described as collected revenue. Unknown legacy delivery charges remain separate.
- The existing design language is retained. Phase 10 owns visual redesign.

### D-014: Phase 7 managed shipment and return lifecycle
- Status: Owner approved implementation through Phase 7; local verification only. No production rollout or Phase 8 work is authorized here.
- One shipment represents the whole managed order. Preparation requires a confirmed order and valid active allocations. Courier preparation records carrier and tracking number; manual preparation records staff delivery details. Internal notes remain protected.
- Dispatch atomically consumes every allocation, decreases physical and reserved units by the same quantity, and appends one movement per line. Available units remain unchanged. Ordinary cancellation is limited to before dispatch and closes an existing preparation in the same transaction.
- Dispatched and in-transit shipments may be delivered or marked failed. Delivery fulfills the order without another stock change. Failure never restocks. A failed delivery may be reattempted before a return is recorded.
- Staff may record multiple inspected return receipts within dispatched quantities. Each unit is either sellable or unsellable; only sellable units increase physical stock. Full return is a distinct shipment outcome. Partial returns retain the delivery outcome and remain visible for staff resolution. No refunds or payment processing are included.
- The high-entropy order reference is a bearer credential for customer-safe tracking. Tracking omits contact, address, internal notes, staff actors and database IDs, and uses no-store, noindex, no-referrer and rate limits. Legacy orders receive no inferred shipment or stock operations.

### D-013: Phase 6 transactional reservation and cancellation
- Status: Owner approved for Phase 6 implementation. No deployment or real-shopper enablement is authorized in this phase.
- Cart additions do not allocate stock. A successful new order request reserves every item atomically; a shortage or any validation failure accepts none. Product `inventory.reservedStock` remains the authoritative aggregate and equals active per-order reservation records. Available stock is physical minus reserved.
- Reservations remain active through staff review and confirmation without automatic expiry. Cancellation from new, reviewed or confirmed releases every active allocation exactly once in a transaction, leaves physical stock unchanged, and requires a staff reason. Dispatch consumption, shipment and returns belong to Phase 7.
- Legacy orders without `reservationManaged: true` have no inferred allocations. Their cancellation never releases stock. Staff must review open historical commitments and any pre-existing nonzero reserved balance without matching records before rollout.
- Newly reserved orders cannot enter the legacy fulfilled status until Phase 7 dispatch exists. Historical fulfilled records remain readable and are not interpreted as delivered shipments.

### D-011: Phase 4 inventory policy
- Status: Owner approved for the Phase 4 foundation.
- One unique SKU identifies one watch product. Orderable products require tracked, staff-verified opening physical units. Legacy `inventory.quantity` is only a candidate for that count.
- Available units equal physical units minus reserved units. All balances are nonnegative safe integers, and reserved units cannot exceed physical units.
- Stock adjustments require an authenticated staff action, a reason, an operation ID, and an immutable movement. No ordinary product edit may replace stock.
- Low and out of stock monitoring belongs in the admin interface. Implementation default (still configurable): 3 available units through `INVENTORY_LOW_STOCK_THRESHOLD`; the owner described 3 as a proposed initial default. This is an alert threshold, not an order limit.
- No automatic reservation expiration initially. Reservations remain allocated after staff confirmation; cancellation before dispatch releases them; dispatch consumes both physical and reserved units.
- Phase 4 did not create reservations, release them, or dispatch shipments. Phase 5 added fixed delivery charges; Phase 6 implements transactional checkout reservations and cancellation under D-013. Phase 7 adds dispatch, shipment, delivery, and return workflows.
- Do not deploy or enable the expanded inventory workflow for real shoppers before Phase 6 has been implemented and verified.

### D-012: Phase 5 delivery pricing
- Status: Owner approved for implementation in Phase 5. This does not authorize production rollout before Phase 6 reservations are verified.
- Default fixed delivery charge is PKR 250 (25,000 paisa), once per order. Authorized staff may configure a nonnegative fee, including zero, with a reason and audit record. Initialization is an explicit protected staff action and never overwrites an existing policy.
- Delivery is supported nationwide within Pakistan only. International destinations are rejected by the server. Product prices are treated as tax-inclusive; no separate tax is calculated. Tax treatment is a launch configuration requiring verification of applicable obligations before release.
- All prices are computed as safe integer paisa by the server. Customer cart and checkout show the fee and total before submission. A changed fee or policy revision requires customer review and acknowledgement. Accepted orders retain immutable merchandise, delivery, total, revision and tax-treatment snapshots; historical requests with no recorded delivery charge show it as unknown.
- Anonymous checkout and manual staff processing continue. No payments, customer accounts, promotions or complex delivery pricing are included.
- Phase 6 must place pricing validation and stock reservations into a consistent transactional order creation flow. Phase 7 owns shipment and tracking.

### D-001: Storefront scope
- Status: Accepted from the project brief.
- Decision: Build a watch catalog, search and filters, cart, no-payment checkout that submits an order request, and an admin dashboard.
- Consequence: An order request is queued for manual processing; the app must not collect or process payment details.

### D-002: Deferred customer features
- Status: Accepted from the project brief.
- Decision: Defer online payments, customer accounts/login, reviews, and wishlists.

### D-003: Technology boundaries
- Status: Accepted from the project brief.
- Decision: Use strict TypeScript in both the Next.js client and Express/Mongoose server.

### D-005: Customer-facing brand
- Status: Accepted from the user.
- Decision: Use **Sevenco Store** as the customer-facing brand name.

### D-006: Store currency
- Status: Accepted from the user.
- Decision: Display and store product and order amounts in PKR (Pakistani rupees).

### D-007: Product image storage
- Status: Accepted from the user.
- Decision: Use Cloudinary for product image storage. Keep API credentials on the server and expose only signed upload data to the authenticated admin client.

## Proposed for Gate 1

### D-004: Shared API schemas and types
- Status: Accepted at Gate 1.
- Decision: Use a small root `shared/` package for Zod request/response schemas and inferred TypeScript types, consumed by both apps.
- Rationale: Keep client and server validation contracts aligned without duplicating definitions.
- Build order: compile shared contracts before server/client typechecks and builds.

### D-008: Order request status workflow
- Status: Implemented for review in the admin orders slice. Confirm the workflow before staff rollout.
- Proposal: `new` → `reviewed` → `confirmed` → `fulfilled`, with cancellation before fulfillment.
- Open point: Confirm what staff mean by “confirmed” and which transitions are valid.
- Review behavior: only adjacent forward moves are allowed. Cancellation is allowed from new, reviewed or confirmed. Fulfilled and cancelled are final. Staff status changes do not adjust inventory, collect payment or send messages.

### D-009: Admin session and image upload flow
- Status: Proposed; confirm during planning.
- Proposal: Use server-managed admin sessions in secure, HttpOnly, SameSite cookies and direct signed Cloudinary uploads. Keep credentials and signing on the server.
- Open points: Confirm the preferred admin session duration and Cloudinary upload limits/allowed formats.

### D-010: Shared workspace setup
- Status: Accepted at Gate 1.
- Decision: Use npm workspaces for `client/`, `server/`, and a small root `shared/` package of Zod schemas/types.
- Rationale: The user has Node/npm available; a single shared contract package reduces drift between form validation and API validation.
- Consequence: The requested `client/` and `server/` apps share contracts from a root `shared/` workspace.

## Open questions before the affected vertical slices
- Confirm order-request status meanings for the later shipment lifecycle. Inventory reservation/decrement rules are approved in D-011, with implementation deferred to Phases 6 and 7. Delivery and tax rules are approved in D-012.
- Review phone and address requiredness before launch; Pakistan is the only supported delivery country under D-012.
- Confirm admin bootstrap (first password provision), session duration, and whether one `admin` role is enough for launch.
- Confirm Cloudinary limits (allowed formats, max file size/count, image transformations) and whether public IDs should be organized per product.
- Confirm whether product/category/brand removal means archive only, and whether referenced categories/brands may be archived.
- Confirm storefront search scope and whether the given assets/logo exist; none were found in the repo.
- Confirm whether Home should use a curated `featuredRank` field and whether to pursue a 3D viewer or scroll showpiece after core flows.
- Confirm PKR display convention (`PKR 1,250` vs `Rs 1,250`) and any approved product copy/brand voice.

## Phase 10 navbar approval

Phase 10 navbar spec is approved: retain Sevenco Store; show eligible categories and brands using existing catalog endpoints; keep desktop Compare/Track order, move them into the mobile menu; expand search with no autocomplete/new API; sticky opaque header; mobile panel below the header with persistent search/cart access. Theme changes apply only to the storefront; admin appearance is preserved.

## Deferred
- Owner requested a later, visibly labeled sample-review presentation. Customer accounts, customer review submission and video uploads remain future work subject to separate scope and backend approval.
- Phase 10 customer reviews are excluded. A curated collection from existing product data replaces the earlier exclusive-offers idea; no discount claims are authorized.
- Consider payments, customer accounts, reviews, or wishlists only after the current scope is approved and delivered.
- Split shipments, partial dispatch, automatic courier integrations, automated messaging, refund processing, and customer account based reference recovery.
# D-016: Phase 9 application-only readiness boundary

- The owner confirms Vercel, Railway, MongoDB Atlas and Cloudinary are already connected and operational. Phase 9 excludes deployment, provider inspection/configuration and repeat live integration checks.
- Reconciliation diagnostics remain authorized, read-only and bounded. No physical stock, historical reservation or movement is inferred or repaired automatically.
- Product text-index replacement is rehearsed in isolation. Production migration, backup/restore and any live stock correction require separate evidence and authorization. Phase 10 remains the visual redesign.


## Appearance decision (2026-12-24)

The user confirmed light and dark modes apply to both the storefront and Admin Portal. The initial appearance follows the device setting; an explicit visitor choice should persist. This supersedes the earlier admin visual-exclusion restriction only for theme functionality.

## Footer reference redesign (2026-12-24)

The owner approved a footer-only adaptation of the supplied reference. Keep the existing public navigation and appearance control; use footer-scoped dark colors in both site themes. Omit unverified contacts, social links, payment methods, policies, cookie controls and the newsletter form until their information and functionality are approved and available. No newsletter endpoint or privacy route is included in this slice.

## Footer placeholder content (2026-12-24)

The owner subsequently authorized temporary sample content and creative freedom for the footer, superseding the earlier omission of sample contact information. Example address, contact details and hours must be visibly identified as examples and replaced before launch. The newsletter remains unavailable until backed by a real subscription service and privacy policy. Social and legal labels are placeholders until real destinations are supplied. No payment method is implied.

## Comparison removal and button hover (2026-12-24)

The owner requested removal of the watch comparison feature, including its page, controls, dedicated API and stored selections. This supersedes earlier comparison decisions. On page load the retired `sevenco.compare.v1` local-storage key is removed; other browser storage is untouched. Existing catalog, cart, order and tracking APIs remain in place. Text submit actions use the homepage arrow treatment, while icon-only controls keep their existing icons. Button hover remains green and respects reduced motion.
