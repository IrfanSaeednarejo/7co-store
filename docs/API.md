# REST API plan

## Phase 8 workflow endpoints

| Route | Behavior |
|---|---|
| `POST /products/verify` | Public, validated batch of 1–20 unique `{id,slug}` pairs; returns current public price, availability, quantity limit, image or missing state. No reservation occurs. Next relays via `/api/cart/verify`. |
| `POST /api/compare` (Next) | Validated maximum three slugs; relays current public detail reads for anonymous comparison. |
| `GET /admin/reconciliation` | Authenticated read-only opening-stock exceptions, Product reserved versus active allocation differences, and unresolved legacy orders; all counts with bounded 100-row samples. |
| `GET /admin/reporting?from=&to=` | Authenticated operational counts and immutable order-value aggregates. Dates are inclusive PKT calendar days. Current active reservation counts are snapshot values. |
| `GET /admin/shipments?returns=&from=&to=&sort=` | Existing queue with partial/full return filters, PKT last-update dates and stable oldest/newest paging. |

The new read endpoints inherit private no-store admin headers and existing staff authorization. Public batch and comparison endpoints accept bounded JSON and only return published catalog fields. Errors use the existing API envelope on Express routes.

Report definitions: accepted count and merchandise/delivery/fulfilled request values use orders submitted within the selected inclusive PKT dates. Merchandise uses `subtotalPaisa`, falling back to the historical merchandise-only `totalPaisa`; recorded delivery sums only stored `deliveryFeePaisa`. Unknown delivery count includes accepted orders without that field. Fulfilled request value sums immutable `totalPaisa` for accepted-cohort orders whose current status is fulfilled. Reviewed/confirmed/cancelled counts use their recorded status event time. Dispatched, delivered and failed counts use the shipment's corresponding stored timestamp; `failedAt` is the latest failure timestamp on a shipment. Returned units use receipt time. Active reservation count/units are current snapshots and ignore date filters. None of these are payment or revenue figures.

## Phase 7 shipment and tracking routes
All `/api/v1/admin` routes require the existing staff session; writes also require exact Origin and CSRF. Mutations use UUID `mutationId`, compare expected revision and recover matching committed retries. Conflicting mutation reuse or stale state returns 409.

| Route | Purpose |
|---|---|
| `GET /admin/shipments`, `GET /admin/shipments/awaiting-preparation`, `GET /admin/shipments/metrics` | Protected paginated/searchable history, preparation queue and database-derived workload counts |
| `GET /admin/shipments/:id` | Protected shipment, order snapshot, contact/delivery and allocations |
| `POST /admin/orders/:id/shipment` | Prepare one confirmed managed shipment with courier or manual details |
| `PATCH /admin/shipments/:id/status` | Dispatch, transit, delivered, failed or reattempt transition; dispatch and delivery are transactional |
| `POST /admin/shipments/:id/returns` | Record physically received and inspected line quantities; restock sellable units transactionally |
| `GET /orders/tracking/:reference` | Customer-safe tracking by full private reference only |

Tracking returns reference, accepted summary, request status, shipment status, allowed courier fields, event times and aggregate returned quantity. It omits customer contact/address, staff actors, internal notes/failure reasons and database IDs. Unknown or invalid references return 404. Headers include no-store, no-referrer and noindex; tracking reads are rate limited.

## Phase 4 inventory endpoints

All routes below are under `/api/v1/admin`, require an active staff session, and inherit origin/CSRF checks for writes. JSON uses the existing `{data,meta?}` / `{error}` envelopes. Response contracts live in `shared/src/inventory.ts`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/inventory/summary` | SKU count, physical/reserved/available unit totals, low/out/unreconciled product counts and threshold. |
| GET | `/inventory` | Name/SKU search; category and stock status filters; sort and pagination. |
| GET | `/inventory/:id` | One balance, legacy quantity candidate, status and revision. |
| GET | `/inventory/:id/history` | Paginated immutable movement history. |
| POST | `/inventory/:id/opening` | Confirm `physicalStock`, `revision`, `mutationId`, and reason once. |
| POST | `/inventory/:id/adjustments` | Apply signed `delta`, type, `revision`, `mutationId`, and reason. |

Writes reject stale revisions, negative or unsafe balances, reductions below reserved stock, and operation IDs reused with different data. An identical retry returns the committed movement. Public product responses retain `available` and `quantityLimit`, derived from reconciled physical minus reserved stock. Public responses do not include reserved stock or movements. Phase 6 checkout adds transactional reservation.

Base path: `/api/v1`. JSON success responses use `{ "data": ..., "meta"?: ... }`. Errors use `{ "error": { "code", "message", "fieldErrors"?: ..., "requestId" } }`. Every request body, query, and path parameter is validated on the server with the shared Zod contract in `DECISIONS.md` D-004. Money is PKR in paisa (`pricePaisa`) in the API; the UI formats it as PKR.

## Public

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /health` | none | `200 {data:{status:"ok",service:"sevenco-store-api"}}` (liveness) | — |
| `GET /health/ready` | none | `200 {data:{status:"ready"}}` | `503 {error:{code:"NOT_READY",...}}` until MongoDB is configured and connected |
| `GET /products` | `q`, `category`, `brand`, `minPricePaisa`, `maxPricePaisa`, `sort` (`featured`, `newest`, `price-asc`, `price-desc`), `page`, `pageSize` | `200 {data:CatalogCard[],meta:{page,pageSize,totalPages,totalItems}}` | `400` invalid query, `503` database unavailable |
| `GET /products/:slug` | slug | `200 {data:ProductDetail,related:CatalogCard[]}` | `404` invalid slug, unknown, or unpublished, `503` database unavailable |
| `GET /categories` | none | `200 {data:[{name,slug}]}` for active categories | `503` database unavailable |
| `GET /brands` | none | `200 {data:[{name,slug}]}` for active brands | `503` database unavailable |
| `POST /orders` | `CreateOrderRequest` with UUID v4 idempotency key, contact and delivery fields, optional note, and product IDs, quantities and expected unit prices | `201 {data:{reference,status,submittedAt}}`, or `200` with the same reference on an identical retry | `400/422` invalid input; `409` price or availability changed or key reused with different details; `429` throttled; `503` service unavailable |
| `GET /orders/confirmation/:reference` | high-entropy reference | `200 {data:{reference,status,items,totalPaisa,currency,submittedAt}}` | `404` unknown reference; no customer PII returned |

The server reloads current prices and availability before saving an immutable order snapshot. Contact name, email, phone, street address, city and country are required. Apartment or landmark, region, postal code and an order note are optional.

Expected unit prices detect customer-visible differences. The server uses prices from MongoDB to calculate the PKR merchandise subtotal. The unique idempotency key protects retries and concurrent submissions. An order starts as `new` and carries a 128-bit random receipt reference. Confirmation returns a public-safe item snapshot and omits customer, delivery and note fields. Responses use `Cache-Control: no-store`.

The public catalog returns active products. Each card includes `name`, `slug`, `pricePaisa`, `currency`, `available` and the first usable Cloudinary image by position, or `null`. Category and brand filters take active slugs. Search uses MongoDB text matching on name and description. Page size defaults to 12 and is capped at 48. Pages beyond the result set resolve to the last page. Featured ordering puts explicitly ranked products first, followed by newest products.

For catalog display, tracked inventory with zero or missing quantity is unavailable. Active products without quantity tracking are shown as available. This display rule does not reserve or decrement inventory.

Product detail returns the product ID, slug, name, PKR price, descriptions, usable Cloudinary images in display order, specifications, active brand and categories, availability and a quantity limit. A null limit means stock is untracked, and zero means unavailable. Related cards are active products from shared active categories, capped at three. The page saves the selected product ID, slug, last-seen price and quantity on the device for the next cart slice.

## Admin authentication

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `POST /admin/auth/login` | `{email,password}` and the configured storefront origin | `200` plus session cookie and the session response below | `401`, `403`, `415/422`, `429`, `503` |
| `POST /admin/auth/logout` | session cookie, storefront origin, and `X-CSRF-Token` | `204`, revokes session and clears cookie | `401/403`, `503` |
| `GET /admin/auth/session` | session cookie | `200 {data:{admin:{id,email,displayName},csrfToken,expiresAt,expiresInMs}}` | `401`, `503` |

The browser uses an identical-origin Next.js relay. The API creates an opaque HttpOnly, SameSite=Strict session cookie and stores its HMAC in MongoDB. HTTPS uses the host-only `__Host-sevenco-admin` cookie with Secure. The only HTTP exception is local development over loopback. Defaults are 30 minutes idle and eight hours absolute. All future protected admin mutations require the exact storefront origin and the active session's CSRF token. Responses are private and non-cacheable.

## Admin orders

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /admin/dashboard` | authenticated cookie | `200 {data:{new,reviewed,confirmed,fulfilled,cancelled}}` | `401/403`, `503` |
| `GET /admin/orders` | `q`, `status`, `from`, `to`, `page`, `pageSize`, `sort` | `200 {data:OrderSummary[],meta}` | `400`, `401/403` |
| `GET /admin/orders/:id` | Mongo ID | `200 {data:OrderDetail}` | `400`, `401/403`, `404` |
| `PATCH /admin/orders/:id/status` | `{mutationId,from,to,note?}` | `200 {data:OrderDetail}` | `422`, `401/403`, `404`, `409` stale status or invalid transition |
| `PATCH /admin/orders/:id/notes` | `{mutationId,note}` | `200 {data:OrderDetail}` | `422`, `401/403`, `404`, `409` key reuse conflict |

Order list search accepts an order reference prefix starting with `SV-`. Date bounds include the full selected calendar days in Pakistan Standard Time. Sorting uses submission time with a stable ID tie-break. The list includes customer display names, while contact information, delivery details, and internal notes are visible only on authorized detail responses. Line count measures distinct snapshot rows.

Both mutations require the existing session cookie, storefront origin, and CSRF token. Send a UUID v4 as `mutationId` and reuse it after a lost response for an identical retry. Status changes check the expected `from` value and append the attributed event in the same update. See D-008 for the workflow under review.

## Admin catalog

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /admin/products` | search/status/category/brand/page/pageSize/sort | `200 {data:Product[],meta}` | `400`, `401/403` |
| `POST /admin/products` | `ProductInput` | `201 {data:Product}` | `400/422`, `401/403`, `409` duplicate slug/SKU |
| `GET /admin/products/:id` | Mongo ID | `200 {data:Product}` | `400`, `401/403`, `404` |
| `PATCH /admin/products/:id` | partial `ProductInput` | `200 {data:Product}` | `400/422`, `401/403`, `404`, `409` |
| `DELETE /admin/products/:id` | Mongo ID and `{revision}` | `204`, archived | `422`, `401/403`, `404`, `409` stale revision |
| `POST /admin/uploads/signature` | `{filename,contentType,bytes}` | `200` with signed upload fields and verification proof | `422`, `401/403`, `429`, `503` |
| `POST /admin/uploads/verify` | `{publicId,expiresAt,proof}` | `200 {data:{publicId,secureUrl,width,height}}` | `401/403`, `409` upload pending, `422` rejected asset, `503` |
| `GET /admin/categories` / `GET /admin/brands` | query/page | `200 {data:...}` | `400`, `401/403` |
| `POST /admin/categories` / `POST /admin/brands` | respective input | `201 {data:...}` | `400/422`, `401/403`, `409` duplicate slug |
| `PATCH /admin/categories/:id` / `PATCH /admin/brands/:id` | partial respective input | `200 {data:...}` | `400/422`, `401/403`, `404`, `409` |
| `DELETE /admin/categories/:id` / `DELETE /admin/brands/:id` | ID and `{revision}` | `204`, archived | `422`, `401/403`, `404`, `409` referenced or stale |

Product and taxonomy updates include the current `revision` alongside edited fields. Archive requests send `{revision}` and preserve records. `GET /admin/catalog/options` supplies brand and category choices. Catalog writes use MongoDB transactions for reference integrity and require replica-set support.

`POST /admin/uploads/signature` takes `{filename,contentType,bytes}` and issues an allowlisted signed request plus staff-bound verification proof. `POST /admin/uploads/verify` takes `{publicId,expiresAt,proof}` and verifies the image through Cloudinary before accepting it. Product writes take `images:[{publicId,alt}]` in display order. They only accept recorded verified assets or valid existing images on the edited product. See [ADMIN_CATALOG.md](ADMIN_CATALOG.md) for review limits and setup.

## Shared schemas and status codes

### Phase 5 delivery pricing

`GET /api/v1/delivery-pricing` returns `{data:{currency:"PKR",deliveryFeePaisa,supportedCountry:"Pakistan",taxInclusive:true,revision}}` with no staff details and `Cache-Control: no-store`. Missing configuration returns 503; zero is an explicit valid fee.

Protected `GET /api/v1/admin/delivery-policy` returns the policy or `null`. `POST /api/v1/admin/delivery-policy/initialize` accepts `{mutationId,reason}` and inserts the approved default. `PATCH /api/v1/admin/delivery-policy` accepts `{mutationId,expectedRevision,deliveryFeePaisa,reason}`. Both mutations require the existing admin session, Origin and CSRF checks, and use a transaction for policy and audit. Stale revisions or conflicting mutation IDs return 409.

New `POST /api/v1/orders` requests include `expectedDeliveryFeePaisa` and `expectedDeliveryPolicyRevision`. The server reads the current policy, validates Pakistan as destination, verifies products and prices, and computes safe integer `subtotalPaisa + deliveryFeePaisa = totalPaisa`. A stale fee returns 409 `DELIVERY_PRICE_CHANGED` with `error.currentPricing`; no order is saved. An accepted idempotency key is looked up first and returns its original reference and pricing on an identical retry, even after a policy change. Legacy accepted retries retain their old request hash; legacy payloads cannot create new orders. Receipts and admin details expose nullable delivery fields for historical records. Checkout requests never include a trusted client total.

Phase 5 originally validated pricing at the server policy read before order creation. Phase 6 moved this read into the order transaction and added a policy write fence so concurrent fee changes conflict with checkout acceptance.

### Phase 6 reservation lifecycle

New `POST /api/v1/orders` requests commit Product reserved-stock changes, one reservation and one movement per item, and the order snapshot in a single MongoDB transaction. The server guards each product update using its current status, price, inventory revision and database-computed available units. `ITEM_UNAVAILABLE`, `PRICE_CHANGED`, `DELIVERY_PRICE_CHANGED` and `INVENTORY_RECONCILIATION_REQUIRED` accept no partial order. A matching accepted idempotency key returns its original receipt and does not reserve again. Uncertain commits are recovered by key and request hash where possible; otherwise the client safely retries its original attempt.

Protected `GET /api/v1/admin/inventory/:id/reservations` lists recent allocations, related order references and whether active allocation units match Product's reserved balance. Protected order detail includes `reservationManaged`, reservation status and allocation entries. `PATCH /api/v1/admin/orders/:id/status` with `to:"cancelled"` requires a reason and uses a transaction to release every active reservation, append release movements and change the order status. Review and confirmation do not touch stock. Reserved orders reject the legacy `confirmed → fulfilled` transition. Public confirmation exposes only `reservationManaged` as a customer-safe allocation indicator.

Shared package: root `shared/` workspace with `zod` request/response schemas and inferred TypeScript types; see D-004. Core schemas: `Product`, `ProductInput`, `Category`, `Brand`, `CreateOrderRequest`, `OrderRequest`, `OrderStatus`, `AdminLogin`, `PaginatedQuery`, and `ApiError`.

Common statuses: `200` read/update; `201` create; `204` delete/logout; `400` malformed query/path; `401` unauthenticated; `403` unauthorized; `404` missing resource; `409` state/uniqueness conflict; `413` upload too large; `415` unsupported media; `422` field validation; `429` throttled; `500` unexpected error. Do not return stack traces or internal secrets.

## Contract examples

`POST /orders` request:

```json
{
  "customer": { "fullName": "A. Customer", "email": "buyer@example.com", "phone": "+92..." },
  "delivery": { "addressLine1": "...", "city": "..." },
  "items": [{ "productId": "...", "quantity": 1 }],
  "customerNote": ""
}
```

`201` response:

```json
{ "data": { "reference": "high-entropy-reference", "status": "new", "submittedAt": "ISO-8601" } }
```

These are planning shapes. Gate 1 must settle address fields, limits, status transitions, session details, upload limits, and delete/archive semantics before code.
# Phase 9 reconciliation response extension

Protected `GET /admin/reconciliation` now includes `invalidBalances`, `orphanedAllocations` and `duplicateAllocations`, each with a full count and at most 100 examples. The response remains read-only and private. Invalid balances are reconciled Product records with non-integer, negative, unsafe, missing or over-reserved stock. Orphans are active reservations referencing a missing Product or OrderRequest. Duplicate groups include reservations of any status sharing one `(orderId, productId)` pair. A per-product reservation detail response accepts the existing `consumed` status.
