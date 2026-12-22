# Operational report

## Purpose and route
Show accurate request and fulfillment activity at `/admin/reporting` without implying payment collection.

## User stories
Staff choose Pakistan calendar dates and inspect accepted requests, status events, shipment outcomes, returns, current reservations and immutable order values.

## Data and API calls
Protected `GET /api/v1/admin/reporting?from=&to=` reads OrderRequest snapshots and status history, Shipment event timestamps and return receipts, and active InventoryReservation rows. Date bounds are inclusive Pakistan calendar days. Current reservation counts are snapshots and are not date-filtered.

## Component tree
`AdminWorkspace → ReportingPage → DateFilters / ActivityCounts / OrderValues`.

## Loading, empty, error, and success states
Server rendering uses the admin loading shell. Empty data shows zeros. Invalid dates show a clear error. API errors offer retry. Success uses labeled numeric cards.

## Responsive behavior
Cards stack on mobile and form controls wrap without horizontal overflow.

## Interactions and motion tokens including reduced-motion fallback
Native date inputs and submit use immediate navigation. No animation is introduced.

## Accessibility
Labeled date inputs, headings, definition lists, visible focus and text explanations define the metrics.

## SEO/metadata
Staff page is noindex; API is authenticated and private no-store.

## Acceptance criteria
Amounts use stored order snapshots, delivery unknowns remain separate, counts derive from real records, and values are called requests rather than revenue.

## Test plan
Known synthetic records, PKT date boundaries, unknown historical delivery, empty period and unauthorized access.
