# Admin Orders List

## Purpose and route
Help staff find and triage order requests. Route: `/admin/orders`.

## User stories
- Search by reference or customer contact/name, filter status/date, sort, and paginate.
- Open an order detail and understand its current state.

## Data and API
`GET /api/v1/admin/orders?q=&status=&from=&to=&page=&pageSize=&sort=`; summary fields include reference, submitted time, customer name, item count, PKR total, and status. Requires admin session.

## Component tree
`AdminLayout → PageHeader → SearchAndFilters → ActiveFilterChips → OrdersTable/OrderCards → Pagination`.

## States
- Loading: table/card skeletons.
- Empty: distinguish no orders from no filter matches; offer clear-filters.
- Error: retry while preserving filter query.
- Success: paginated order summaries with status and PKR total.

## Responsive behavior
Desktop table with sortable headings; mobile card list with reference, date, status, customer name, and total. Filters become an accessible sheet.

## Interactions and motion
Filters are URL-backed; row/card opens detail; bulk actions are out of scope for initial release. Use `fast` 120 ms filter and `standard` 220 ms sheet. Reduced motion removes sheet slide.

## Accessibility and SEO
Table captions/scope and button sort state; mobile cards retain label/value associations. Announce result counts; preserve focus on query updates. `noindex` and protected response caching policy.

## Acceptance criteria
- Staff can search/filter/sort/page and open details.
- Query state is shareable without including customer PII in the URL; search by reference only or redacted contact matching needs Gate 1 confirmation.
- Status labels are textual and not color-only.

## Test plan
Test search/filter combinations, date boundaries, pagination, empty states, network retry, responsive cards, keyboard sort/filter, and authorization.
