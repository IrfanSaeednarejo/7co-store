# Technical architecture proposal

Use the existing npm workspaces. Next App Router renders public catalog and product content on the server where possible. Limit client components to disclosure, filter controls, gallery, cart and forms. Keep /, /catalog, /products/[slug], /cart, /checkout and /order-confirmation/[reference] aligned with the existing specs. Staff routes remain under /admin. Proposed editorial and support routes follow approved content.

Express owns validation, authorization, inventory checks, price calculation and persistence. Reuse the shared Zod contracts. MongoDB and Mongoose own Product, Category, Brand, Order and staff records as described in ../DATA_MODEL.md. Index unique slugs, SKU and order reference. Add query indexes based on the approved catalog filters. Store PKR in integer paisa. Keep watch-specific fields structured for verified movement, dimensions, materials and water resistance. Decide whether color represents an independent SKU before defining variants.

| Contract under /api/v1 | Responsibility |
|---|---|
| GET /products, /products/:slug, /categories, /brands | Public published catalog, validated filters and pagination |
| POST /orders | Accept item identifiers, quantities and approved contact data. Reload prices and availability, then persist an immutable order snapshot and stable reference |
| GET /orders/confirmation/:reference | Return minimal non-PII receipt by high-entropy reference |
| Admin auth, order and catalog endpoints | Authorize every request. Validate status changes and record staff actions |
| POST /admin/uploads/signature | Authorize a short-lived Cloudinary signature scoped to approved upload parameters |

Return existing success and error envelopes with request IDs. Define idempotency key scope and unique persistence before accepting retried order requests. Choose the inventory reservation or decrement rule before checkout implementation. Staff manually process requests. Protect admin with secure sessions, CSRF defenses and rate limits after policy approval.

Cloudinary stores original approved images and public asset identifiers. Deliver responsive sizes, bounded transformations and approved formats. Keep upload credentials on the server. Verify uploaded asset metadata before associating it with catalog records.

GitHub remains source control. Treat Vercel as the proposed client deployment target. Decide API hosting and session/cookie topology in a deployment review before configuring preview or production. Existing docs/API.md and the approved page specs remain the implementation contracts until changes are accepted.
