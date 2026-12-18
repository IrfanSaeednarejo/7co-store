# REST API plan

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
| `POST /admin/auth/login` | `{email,password}` | `200 {data:{admin:{id,email,displayName}}}` plus secure session cookie | `400/422`, `401`, `429` |
| `POST /admin/auth/logout` | authenticated cookie | `204`, clears cookie | `401` |
| `GET /admin/auth/session` | authenticated cookie | `200 {data:{admin:{id,email,displayName}}}` | `401` |
| `GET /admin/dashboard` | authenticated cookie | `200 {data:{orderCounts,latestOrders,catalogCounts}}` | `401/403` |

Proposed session transport is an opaque secure, HttpOnly, SameSite cookie with server-side session storage and CSRF protection for mutations. Confirm session duration and CSRF approach before implementation.

## Admin orders

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /admin/orders` | `q`, `status`, `from`, `to`, `page`, `pageSize`, `sort` | `200 {data:OrderSummary[],meta}` | `400`, `401/403` |
| `GET /admin/orders/:id` | Mongo ID | `200 {data:OrderDetail}` | `400`, `401/403`, `404` |
| `PATCH /admin/orders/:id/status` | `{status,note?}` | `200 {data:OrderDetail}` | `400/422`, `401/403`, `404`, `409` invalid transition |
| `PATCH /admin/orders/:id/notes` | `{note}` | `200 {data:OrderDetail}` | `400/422`, `401/403`, `404` |

## Admin catalog

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /admin/products` | search/status/category/brand/page/pageSize/sort | `200 {data:Product[],meta}` | `400`, `401/403` |
| `POST /admin/products` | `ProductInput` | `201 {data:Product}` | `400/422`, `401/403`, `409` duplicate slug/SKU |
| `GET /admin/products/:id` | Mongo ID | `200 {data:Product}` | `400`, `401/403`, `404` |
| `PATCH /admin/products/:id` | partial `ProductInput` | `200 {data:Product}` | `400/422`, `401/403`, `404`, `409` |
| `DELETE /admin/products/:id` | Mongo ID | `204` (archive semantics proposed) | `400`, `401/403`, `404`, `409` referenced |
| `POST /admin/uploads/signature` | `{filename,contentType}` | `200 {data:{cloudName,apiKey,timestamp,signature,folder,publicId}}` | `400/422`, `401/403`, `413/415`, `429` |
| `GET /admin/categories` / `GET /admin/brands` | query/page | `200 {data:...}` | `400`, `401/403` |
| `POST /admin/categories` / `POST /admin/brands` | respective input | `201 {data:...}` | `400/422`, `401/403`, `409` duplicate slug |
| `PATCH /admin/categories/:id` / `PATCH /admin/brands/:id` | partial respective input | `200 {data:...}` | `400/422`, `401/403`, `404`, `409` |
| `DELETE /admin/categories/:id` / `DELETE /admin/brands/:id` | ID | `204` (archive semantics proposed) | `400`, `401/403`, `404`, `409` referenced |

The browser uploads directly to Cloudinary using a short-lived signature from the authenticated server. Restrict formats, size, and folder server-side. The server stores validated Cloudinary asset identifiers and HTTPS URLs with the product. Never send the API secret to the browser.

## Shared schemas and status codes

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
