# Admin shipments

Phase 8: Queue filters include PKT last-update dates, oldest/newest sort and partial/full return status. Awaiting-preparation counts use a database join instead of loading all shipment IDs. The preparation list remains capped at 200 oldest orders and displays that limit.

## Purpose and route
Staff manage one whole-order shipment and inspected returns. Routes: `/admin/shipments`, `/admin/shipments/new?order=…`, `/admin/shipments/[id]`.

## User stories
Staff can find confirmed orders awaiting preparation, record courier or manual delivery details, dispatch all items, record transit/delivery/failure, reattempt before returns, and inspect physically received goods. Staff can review event and return history.

## Data and API calls
Protected `GET /admin/shipments`, `/admin/shipments/awaiting-preparation`, `/admin/shipments/metrics`, `/admin/shipments/:id`, `/admin/orders/:id`; authenticated and CSRF-protected `POST /admin/orders/:id/shipment`, `PATCH /admin/shipments/:id/status`, `POST /admin/shipments/:id/returns`. Mutations carry UUID identity and expected revision.

## Component tree
`AdminWorkspace → ShipmentQueue → Filters/Pagination → ShipmentDetail → OrderSnapshot/DeliveryDetails → LifecycleActions → Timeline/ReturnReceipts`.

## States
Loading: server-rendered fetch pending. Empty: explicit waiting and search empty messages. Error: unavailable panel and reload; 409 preserves form values and instructs reload. Success: refreshed status/timeline with a status message. Duplicate retries retain the same mutation identity for identical form data.

## Responsive behavior
Lists wrap at mobile widths; detail uses one column on mobile and two on desktop. Controls keep 44 px minimum height. Long references and tracking numbers wrap.

## Interactions and motion
Staff submit semantic forms; dispatch and restock use explicit confirmation prompts with stock effects. Pending controls disable repeat submission. No new animation is introduced, so reduced-motion users receive the same immediate state change.

## Accessibility
Protected noindex/no-store route, visible focus inherited from global tokens, labeled fields, fieldsets for return lines, alert and status feedback, keyboard accessible actions and links. Internal reason and customer details remain staff-only.

## SEO and metadata
Staff routes are noindex and no-referrer; page data are never public metadata.

## Acceptance criteria
Preparation requires valid confirmed allocations; one shipment per order; dispatch consumes all lines atomically; delivery fulfills; failure does not restock; cumulative inspected returns stay within dispatched quantities; duplicate mutation does not double-deduct or restock; legacy orders cannot prepare.

## Test plan
Run `npm run test:shipment` against an isolated replica set, the Phase 4–6 regression suites, and desktop/mobile browser lifecycle with keyboard, conflict and reduced-motion checks.
