# Staff reconciliation

## Purpose and route
Provide a read-only exception register at `/admin/reconciliation` for launch investigation.

## User stories
Staff identify unverified opening stock, mismatched reserved balances, invalid reconciled balances, orphaned active allocations, duplicate product/order allocations, and open historical orders, then inspect relevant protected records.

## Data and API calls
Protected `GET /api/v1/admin/reconciliation` uses database aggregation over Product, InventoryReservation and OrderRequest records. Counts cover all records; each list returns up to 100 examples. No mutation API is used.

## Component tree
`AdminWorkspace → ReconciliationPage → OpeningStock / ReservedDifferences / LegacyCommitments`.

## Loading, empty, error, and success states
The server-rendered page uses the admin loading shell. Empty sections say None. Unavailable data shows retry. Success shows counts, quantity differences and protected detail links.

## Responsive behavior
Lists wrap long names and references and remain one column on mobile.

## Interactions and motion tokens including reduced-motion fallback
Only navigation links are interactive. No animation is used.

## Accessibility
Section headings, named links, visible focus and text quantities carry the meaning beyond color.

## SEO/metadata
Staff page is noindex; the API is authenticated and private no-store.

## Acceptance criteria
Active allocation sums are compared with authoritative Product reserved balance without repair; legacy orders receive no inferred allocation; unauthorized reads fail.

## Test plan
Synthetic mismatch, zero mismatch, unverified opening, legacy order and authorization checks. Confirm the read leaves balances and movements unchanged.
