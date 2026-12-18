# Order confirmation

## Purpose and route
Confirm that an order request was received and explain the next step. Route: `/order-confirmation/[reference]`.

## User stories
- See the reference, submitted items, PKR total, and manual-processing expectation.
- Safely revisit the confirmation without exposing another customer's contact details.

## Data and API
`GET /api/v1/orders/confirmation/:reference`; return only reference, status, item snapshots, total, currency, and submitted time. Do not return customer PII.

## Component tree
`PublicLayout → ConfirmationStatus → ReferenceCard → ItemSummary → ManualProcessingMessage → ContinueBrowsing`.

## States
- Loading: confirmation skeleton.
- Empty: invalid reference becomes not-found.
- Error: transient API error with retry and catalog link.
- Success: concise receipt; state wording reflects current order status without promising a response time.

## Responsive behavior
Single readable column, full-width action on mobile, and copyable reference control with visible feedback.

## Interactions and motion
Copy reference and continue browsing. Use `standard` 220 ms success appearance only; reduced motion renders the completed state immediately.

## Accessibility and SEO
Announce confirmation as a status message, keep reference selectable, and avoid color-only success cues. `noindex`, no analytics containing reference or PII, and no customer details in page metadata.

## Acceptance criteria
- Valid reference shows a correct snapshot and no contact/address fields.
- Invalid reference reveals no information and returns a not-found state.

## Test plan
Test valid/invalid references, API retry, no PII, copy button keyboard feedback, mobile layout, `noindex`, and status announcements.
