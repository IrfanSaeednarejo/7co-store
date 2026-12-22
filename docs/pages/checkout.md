# Checkout order request

Phase 6: Successful submission now reserves every requested product in one MongoDB transaction with the immutable order snapshot. A stock conflict creates no order and refreshes cart availability while preserving customer form fields. Cart additions still do not reserve stock. Accepted idempotency retries recover the original receipt without another allocation. The page continues to show delivery-inclusive PKR totals before submission and collects no payment data.

Phase 5: Checkout limits the country control to Pakistan and the server validates the destination. The summary shows items, subtotal, one delivery charge, tax-inclusive product treatment and final total before submission. The request carries the acknowledged fee and policy revision. A 409 stale fee displays the new quote, preserves form values, and requires an explicit acceptance action. An uncertain network result keeps the original idempotency key and acknowledged quote for recovery. No payment data is collected; Phase 6 owns transactional stock reservation.

## Purpose and route
Collect the minimum customer and delivery details needed to submit a manual order request, without payment. Route: `/checkout`.

## User stories
- Review current items and total in PKR.
- Submit contact, delivery, and optional note information and receive an order reference.
- Understand before submission that this is an order request and no payment is taken online.

## Data and API
Phase 4 checks reconciled available stock at submission but does not allocate it. Simultaneous submissions can still contend until Phase 6 adds transactional reservation. Do not deploy the expanded inventory policy for real shoppers yet.
Revalidate cart with `GET /api/v1/products`; submit `POST /api/v1/orders` with customer, delivery, product IDs, quantities, and optional note. Server calculates prices and totals. Address fields, country defaults, and data-retention policy require Gate 1 confirmation.

## Component tree
`PublicLayout → CheckoutHeading → OrderRequestNotice → CustomerForm → DeliveryForm → OrderSummary → SubmitOrderButton → Privacy/ManualProcessingNote`.

## States
- Loading: revalidate items before enabling submission.
- Empty: redirect to cart with an accessible notice.
- Error: field errors for validation; preserve safe form input; show retryable service failure. Handle `409` product/price change by asking the shopper to review updated cart.
- Success: navigate to confirmation using only the returned high-entropy reference; prevent duplicate submission while in flight.

## Responsive behavior
Desktop uses form and summary columns. Mobile stacks form sections and keeps total/submit in a compact, non-obscuring summary.

## Interactions and motion
Inline validation on blur/submit, clear required markers, explicit submit progress, and a final review of items/totals. Use `fast` 120 ms field feedback and `standard` 220 ms status transitions. Reduced motion disables transitions and focuses the first error on failure.

## Accessibility and SEO
Every field has a label, autocomplete where appropriate, clear required/format hints, and linked error text. Group inputs with fieldsets; announce submission and errors. Route is `noindex`; never put customer details in URL or analytics.

## Acceptance criteria
- No payment UI, payment fields, or payment endpoint.
- Server rechecks products and computes PKR totals; invalid or unavailable items cannot be submitted.
- Successful submission creates exactly one order request and communicates manual follow-up.
- Customer data is not returned to public routes beyond what the shopper entered.

## Test plan
Test required/invalid inputs, keyboard navigation, duplicate-click prevention, server price revalidation, unavailable item conflict, API failure preservation, success routing, and screen-reader error announcements.
