# Admin Inventory

Phase 8: Listing filters, status calculation, sorting, count and pagination run in MongoDB; only the selected page is projected into Node. Summary totals use a MongoDB group aggregation. Reconciliation exceptions have a separate protected read-only page; see `admin-reconciliation.md`.

Phase 6: The detail page includes recent per-order allocations, links to protected order details and an explicit warning when the Product reserved balance differs from active reservation units. Reservation and release movements show related order references. Staff adjustment still cannot reduce physical below reserved. Allocation discrepancy is reported for investigation, never silently repaired.

## Purpose and route
Staff reconcile opening physical units, monitor availability and record auditable adjustments. Routes: `/admin/inventory` and `/admin/inventory/[id]`.

## User stories
- Find a SKU by name, code, category or stock status; distinguish SKU counts from unit totals.
- Confirm a counted opening balance once, then adjust physical stock with a reason.
- Review previous and resulting physical/reserved balances and movement history.

## Data and API calls
Authenticated `GET /api/v1/admin/inventory`, `/inventory/summary`, `/inventory/:id`, `/inventory/:id/history`; protected `POST /inventory/:id/opening` and `/inventory/:id/adjustments`. Shared contracts are in `shared/src/inventory.ts`. The default low-stock alert threshold is 3 available units and may be configured server-side.

## Component tree
`AdminWorkspace → InventoryPage → SummaryCards / FilterForm / InventoryTable / Pagination`; `InventoryDetailPage → BalanceCards / OpeningOrAdjustmentForm / MovementHistory`.

## Loading, empty, error and success states
Server page loading shows the existing admin route shell. Empty results offer clear filters; unavailable reads show retry. Mutation validation and stale revision errors preserve the form. Success refreshes balance/status and prepends the committed movement. A lost response may be retried with the same operation ID and details.

## Responsive behavior
Summary cards wrap on narrow screens. The inventory table scrolls within its own container without widening the page. The detail form remains one readable column.

## Interactions and motion tokens including reduced-motion fallback
GET filters and pagination use URLs. Opening and adjustments require explicit submit. Before submit, show expected physical and available units; disable submission for a locally invalid result. No essential animation is used. Under reduced motion, all feedback remains immediate.

## Accessibility
Use labelled native form controls, table headers/caption, visible focus, text stock states, `role=status` for success and `role=alert` for errors. Links and buttons remain keyboard operable.

## SEO and metadata
Protected routes are noindex; admin API replies use private no-store responses. No staff reason or reserved quantity enters public product responses.

## Acceptance criteria
Opening is confirmed once, operations are retry-safe, stock never falls below reservations, competing edits receive stale conflicts, and all committed changes have exactly one movement. Legacy records show an unreconciled state. A shopper sees only available stock.

## Test plan
Run `npm run test:inventory` with an isolated replica set, then `scripts/local-e2e.mjs` for desktop/mobile, keyboard and reduced-motion checks. Verify opening, adjustment, retry/conflict, rollback, filters, history, legacy products/orders, and storefront availability. Live rollout waits for Phase 6.
