# Admin Order Detail

Phase 6: The protected detail identifies legacy, active, released or discrepant reservation state and lists each allocation with SKU, quantity, timestamps, movement ID and a link to inventory. Review and confirmation retain reserved units. Cancellation requires a reason and explains the release effect before confirmation. Reserved orders cannot use the old fulfilled action; historical fulfilled orders remain readable without shipment claims. Conflicting or failed mutations preserve retry details.

Phase 5: Protected details display the accepted merchandise subtotal, delivery charge, final total, currency, tax treatment and delivery policy revision. Changing the current policy does not alter accepted orders. Historical orders show an unrecorded charge rather than zero.

## Purpose and route
Let staff inspect one order request and move it through its confirmed status workflow. Route: `/admin/orders/[id]`.

## User stories
- Review contact/delivery details, item/price snapshots, and staff history.
- Change status only through allowed transitions and add internal notes.

## Data and API
`GET /api/v1/admin/orders/:id`, `PATCH /api/v1/admin/orders/:id/status`, `PATCH /api/v1/admin/orders/:id/notes`. Requires an admin session. Mutations require the storefront origin, CSRF token and a mutation ID. The review workflow is in D-008.

## Component tree
`AdminLayout → BackLink → OrderHeader (reference/status/date) → CustomerAndDelivery → ItemSnapshotList → Totals → StatusWorkflow → StaffNotesAndHistory`.

## States
- Loading: section skeletons.
- Empty: unknown ID returns admin 404.
- Error: status conflict reloads current state; other errors preserve note draft and offer retry.
- Success: details and audit history; mutations display clear confirmation.

## Responsive behavior
Desktop two-column detail and workflow; mobile single column with sticky status action below safe content, never covering fields.

## Interactions and motion
Status action opens a confirmation dialog with next state and optional note; saving disables repeat submission. Use `standard` 220 ms dialog. Reduced motion removes transition and places focus on dialog heading.

## Accessibility and SEO
Protected route, noindex/no-store; clear names for all status controls; status announcements; keyboard dialog focus management. Customer data visible only to authorized staff and not sent to analytics.

## Acceptance criteria
- Details reflect immutable order snapshots, not current catalog data.
- Invalid status transitions are rejected by client and server.
- Staff notes are private; each transition is attributed and timestamped.

## Test plan
Test all allowed/denied transitions, stale state `409`, note validation, PII visibility only when authenticated, audit history, dialog keyboard behavior, and mobile layout.
