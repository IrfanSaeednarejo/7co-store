# Track Order

Phase 8: The tracking detail offers a copyable private link, keeps the reference selectable, and explains that received returned units are under staff review. Keyboard submission and reduced-motion mobile tracking are covered by the local browser suite. Lost references require staff-assisted handling under the private procedure in `docs/DEPLOYMENT.md`; no public identity lookup is available.

## Purpose and route
Customers enter their private bearer reference at `/track-order` and view `/track-order/[reference]`.

## User stories
Customers see their accepted summary and request, preparation, dispatch, transit, delivery, exception and safe return progress without signing in.

## Data and API calls
`GET /api/v1/orders/tracking/:reference` accepts only the full 128-bit random reference. The response explicitly projects the reference, item/pricing snapshot, request status, safe shipment status, approved courier fields, event times and returned unit count.

## Component tree
`StorefrontHeader → ReferenceForm → TrackingStatus → ShipmentTimeline → AcceptedOrderSummary → StorefrontFooter`.

## States
Initial entry, invalid format with inline alert, unknown reference 404, temporary error with retry, and current tracking success. Legacy orders show no inferred shipment.

## Responsive behavior
The entry form and timeline use a single readable column. References and tracking numbers wrap at narrow widths.

## Interactions and motion
Form submit navigates by private reference. Receipt links to tracking and exposes a selectable/copyable reference. No essential animation is used; reduced-motion behavior is immediate.

## Accessibility
Labeled input, native keyboard submit, inline alert, heading hierarchy, time elements and text labels beyond color. The private reference is a bearer credential; users are told to keep it private.

## SEO and metadata
Noindex/nofollow, no-store, no-referrer at the application boundary. No analytics or logs should carry the reference. Unknown references reveal no customer information.

## Acceptance criteria
Valid references show only approved data; invalid and unknown references are safe; personal contact/address, staff actor, internal reason and database IDs are absent. API reads are rate limited.

## Test plan
Test valid/invalid/legacy references, full JSON privacy projection and response headers, browser keyboard/mobile layout, link from receipt, and reduced-motion behavior.
