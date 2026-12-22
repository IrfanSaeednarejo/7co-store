# Architecture

## Phase 8 read paths

Anonymous cart refresh sends at most 20 `{id,slug}` pairs per request through a same-origin Next relay to a single indexed Product read. Larger carts use sequential batches. Comparison persists only up to three slugs and reads current public product details; it never duplicates checkout validation. Catalog search combines exact SKU/name and weighted text results with active brand/category name matches and stable sort keys.

Admin inventory filters and summary run as MongoDB aggregation stages. Reconciliation joins Product with active reservations inside MongoDB and returns counts plus bounded examples. Awaiting-preparation counts use a Product-independent OrderRequest-to-Shipment join instead of a global Shipment ID list. Reporting aggregates order snapshots, status events, shipment timestamps, returns and current active reservations. All admin routes remain behind `requireAdmin`.

## Phase 7 shipment transactions
`Shipment.orderId` is unique. A managed confirmed order can create one preparing shipment after active reservations and aggregate product balances are verified. Dispatch is one MongoDB transaction over Shipment, OrderRequest, Product, InventoryReservation and InventoryMovement. Each item decrements physical and reserved stock, marks its allocation consumed and writes a line movement. The guarded shipment revision/status write is the operation's commit witness; a repeated mutation ID is looked up before another deduction and after uncertain commit. No courier calls occur in the transaction.

Cancellation reads and closes a preparing shipment within its existing release transaction. Dispatch and cancellation write the same shipment and order state, so one competing transaction must conflict. Delivery changes Shipment and OrderRequest in one transaction. Return receipts, sellable stock increments, return movements and shipment history share a transaction. Every stock operation checks safe integer bounds and active-allocation aggregate accounting; discrepancies block operations.

Public tracking projects an allowlist from OrderRequest and Shipment. The reference has 128 random bits and is treated as a bearer secret. The API and Next pages use no-store and no-referrer; the tracking API adds noindex and a tighter read limit. Customer-facing responses exclude staff attribution, internal reasons, contact/address, and database IDs.

## Monorepo layout
- `client/`: Next.js App Router UI for public storefront and staff admin; TypeScript, Tailwind, strict mode.
- `server/`: Express API; TypeScript, Mongoose, MongoDB; all business validation and authorization enforced here.
- `shared/`: Zod request/response schemas and inferred types shared by client and server; accepted at Gate 1 in `DECISIONS.md` D-004.
- `docs/`: product/design decisions, architecture and page specifications.
- Impeccable is project-local in `.agents/skills/impeccable/`; its Codex hook manifest is `.codex/hooks.json` and needs user approval through `/hooks`.

## Process and request flow
Phase 6 checkout uses one MongoDB transaction for order lookup, policy validation and write fence, product validation and guarded reserved-stock updates, reservation records, movement history and the order snapshot. Every participating query/write uses its session. The policy fence is a private write to the policy document, so a concurrent staff fee update conflicts and retries against the latest revision. Product updates guard status, price, revision, reserved balance and database-computed available quantity. A failed item aborts all writes. Staff cancellation uses a second transaction to release all allocations and record order history. There are no external side effects inside either transaction.

Accepted idempotency keys are also checked before opening the transaction, and again within it. After an uncertain commit or duplicate-key race, the API reads the accepted request by key and matching hash before returning success. The original quote, product snapshots and totals remain unchanged. Legacy accepted retries remain supported; legacy payloads cannot create new orders. This flow requires a transaction-capable MongoDB replica set and has no unsafe write fallback.
Phase 4 inventory stores the authoritative physical and reserved balances in Product. The admin inventory router uses guarded product updates and a movement insert in one MongoDB transaction. Public catalog projections derive available stock; unreconciled products project as unavailable. Phase 6 adds transactional checkout allocation. The local implementation remains undeployed for real shoppers.
1. Next.js renders the public storefront or protected admin screens.
2. Client calls the Express API over JSON. Admin mutations include the session cookie and CSRF protection.
3. Express applies request ID/logging, security headers, restrictive CORS, and rate limits; Zod validates params/query/body before handlers.
4. Handlers apply domain rules and Mongoose reads/writes. MongoDB is the source of catalog and order-request state.
5. The API returns a stable `{data,meta?}` or `{error}` envelope. Error middleware maps expected failures and hides internals.

Checkout posts product IDs and quantities. Server reloads the current PKR price and availability, then saves an immutable order snapshot. No payment authorization or customer account is involved. Staff review requests in the authenticated admin UI.

Admin image flow: authenticated client asks server for short-lived Cloudinary signature; server validates requested format/folder and signs using a server-only API secret; browser uploads directly to Cloudinary; client saves verified asset identifiers/HTTPS URL with the product record. Limits and allowed formats are Gate 1 questions.

## Workspace and build order
Use npm workspaces at the monorepo root for `client`, `server`, and `shared/`. Strict TypeScript in each package. Build shared contracts first, then server and client. Keep app-specific configs inside each package and common formatting/lint settings at root.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | client | Public API origin; no secret values |
| `PORT` | server | API listen port |
| `MONGODB_URI` | server | MongoDB connection string |
| `CLIENT_ORIGIN` | server | Allowed CORS origin |
| `ADMIN_SESSION_SECRET` | server | Signing/deriving admin session and CSRF values; strong random local/production secret |
| `CLOUDINARY_CLOUD_NAME` | server | Cloudinary account identifier |
| `CLOUDINARY_API_KEY` | server | Cloudinary upload-signing credential |
| `CLOUDINARY_API_SECRET` | server | Server-only signing secret |

Use validated environment loading at process startup and fail fast with a safe variable-name error. Commit `.env.example` with blank/example placeholders only. Never put MongoDB/session/Cloudinary secrets in `NEXT_PUBLIC_*`, logs, source code, or API responses.

## Error handling and logging
- Validate untrusted input at the server boundary; reject unknown fields for mutations.
- Use request IDs and structured logs. Redact passwords, cookie/session values, Cloudinary signatures/secrets, and customer contact/address fields.
- Map validation to `400/422`, auth to `401/403`, not found to `404`, conflicts to `409`, throttles to `429`, and unexpected failures to generic `500`.
- Return a stable error envelope with safe message and field errors; never return stack traces or database details.
- Health reports liveness; readiness checks required dependencies without revealing connection details.

## Security baseline
- Helmet, TLS at the deployment edge, exact-origin CORS with credentials only for the client origin, secure/HttpOnly/SameSite cookies, CSRF defenses for mutations, and per-route rate limits.
- Hash admin passwords with a modern password hash; seed an admin through an explicit secure setup path, never a committed default credential. Confirm bootstrap mechanism and session lifetime at Gate 1.
- Server-side authorization on every admin endpoint; validate Mongo IDs, slugs, enums, upload formats, sizes, and Cloudinary folders.
- Recompute order prices and totals on the server. Avoid PII in URLs and analytics, and return only the minimum confirmation data.
- No online payments, customer account system, reviews, or wishlists in this scope.
