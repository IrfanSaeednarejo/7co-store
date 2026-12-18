# Decision log

## Accepted context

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
- Confirm order-request statuses/transitions, inventory reservation/decrement behavior, and whether shipping/tax are included in displayed totals.
- Confirm the checkout address fields and whether the country is always Pakistan; define phone/address requiredness.
- Confirm admin bootstrap (first password provision), session duration, and whether one `admin` role is enough for launch.
- Confirm Cloudinary limits (allowed formats, max file size/count, image transformations) and whether public IDs should be organized per product.
- Confirm whether product/category/brand removal means archive only, and whether referenced categories/brands may be archived.
- Confirm storefront search scope and whether the given assets/logo exist; none were found in the repo.
- Confirm whether Home should use a curated `featuredRank` field and whether to pursue a 3D viewer or scroll showpiece after core flows.
- Confirm PKR display convention (`PKR 1,250` vs `Rs 1,250`) and any approved product copy/brand voice.

## Deferred
- Consider payments, customer accounts, reviews, or wishlists only after the current scope is approved and delivered.
