# Guest checkout redesign proposal

Status: proposed for slice review. Route `/checkout`; mode: task completion. Inherit the approved storefront color and typography direction with a restrained, legible checkout. The existing `docs/pages/checkout.md` and current source define functional behavior. Admin and shared global styles remain untouched.

## Purpose and contract

Help a guest review a manual order request and submit contact and delivery details without online payment or account creation. Preserve existing cart verification, quoted delivery fee and policy revision, integer-paisa totals, Pakistan-only delivery, field rules, server validation, idempotency key and duplicate-submit lock, order reservation, error recovery and private-reference confirmation. No production order will be submitted during testing. Retain checkout `noindex` and no-referrer metadata and avoid exposing entered personal information in URLs.

## Proposed composition

```text
Desktop: Cart / Checkout
         Checkout + existing manual order/no-payment explanation
         [contact details and delivery form] | [items + subtotal]
         [optional note]                    | [delivery + total]                                            | [submit request]
Mobile:  heading and explanation / contact / delivery / note /
         full-width order summary and submit
```

Use a calm black canvas, readable Inter labels, clear sections and a flat dark summary surface. Inputs keep persistent labels, existing autocomplete and keyboard types, and clear focus/error states. Preserve mandatory markers, field grouping and current customer-facing text. No decorative motion or sticky control covers a field or error. Keep the existing storefront header for this slice: changing the global header would require its own reviewed change and must not disturb cart access or admin.

## States and safety

Preserve cart loading/empty redirect, blocked/invalid storage, field validation and first-error focus, current-price or availability conflicts, unavailable delivery quote with retry, changed delivery charge and explicit acceptance, pending submission lock, lost-response retry with the original attempt key, and confirmation navigation only after a validated successful response. Preserve entered form values through recoverable errors. Show merchandise subtotal, supported delivery charge, tax treatment and total exactly when the current application can establish them. Do not invent payments, delivery estimates, discounts or trust guarantees.

## Isolation and verification

Scope styles to checkout; do not alter shared primitives, header, provider, APIs, schemas or order-processing logic. No new libraries or assets are proposed. Test using intercepted synthetic responses or an isolated test database: required/invalid fields and focus, price/stock conflicts, quote changes and explicit acknowledgement, network failure with form preservation, duplicate submission protection and success routing, without real orders. Inspect 320, 375, 390, 768, 1024, 1440 and 1920 px; check reduced motion, keyboard and admin appearance. Run lint, typecheck/build and applicable checkout regressions. Record missing accessibility, live data and performance checks accurately.

Baymard's [checkout research](https://baymard.com/blog/checkout-flow-ux-optimization) supports clear guest checkout and avoiding unnecessary friction; this proposal retains the existing anonymous flow and disclosures rather than adding a new checkout step.

## Implementation and review

Implemented locally with checkout-scoped styles, labeled fields, dark surfaces and a clear summary. Submission, validation, price, reservation and recovery code was not changed. The existing storefront header remains; no new dependency or API was added.

Lint and production build (including TypeScript) passed. Browser checks using only intercepted synthetic responses covered all seven requested widths without page-level overflow, required-field validation and first-error focus, a failed request with field preservation, reuse of the idempotency key on retry, delivery-price change and explicit acceptance, and navigation after a synthetic successful response. All order requests were intercepted; no order reached the backend. [Mobile](screenshots/checkout-390.png) and [desktop](screenshots/checkout-1440.png) captures were visually inspected.

Not checked in this pass: real API and transaction behavior, double-click contention, stock/price conflict, full keyboard sequence or screen reader, automated accessibility, performance and separate admin visual comparison. Existing release gates remain in force. No deployment or commit.
