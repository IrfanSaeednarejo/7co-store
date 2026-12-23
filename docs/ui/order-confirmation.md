# Order confirmation redesign proposal

Status: proposed for slice review. Route `/order-confirmation/[reference]`; mode: task completion/read. Inherit the storefront visual direction with a restrained receipt. The existing `docs/pages/order-confirmation.md`, response schema, and source remain authoritative.

## Purpose and data

Confirm receipt of a manual order request, display the private reference and accepted item/pricing snapshot, and provide supported tracking and catalog actions. Data comes exclusively from `GET /api/v1/orders/confirmation/:reference`; the current projection includes no contact or address details. Preserve the bearer-reference privacy model, no-store fetching, noindex/nofollow and no-referrer behavior. Do not add personal information, delivery promises, payment claims, or new order statuses.

## Composition

```text
Order request received
Existing manual follow-up text
Allocation note only when reservationManaged is true
[Order reference / selectable reference / copy and feedback]
Requested watches: real item snapshots, quantities, prices
Subtotal / recorded delivery and total / supported tax note
Track this order / Continue browsing
```

Use one readable column, black canvas, dark flat reference surface, Inter headings, carefully wrapping reference text and restrained green accents. Keep the historical missing-delivery state distinct. Mobile actions remain at least 44px with no horizontal overflow. Do not add motion that delays content. Preserve all existing text semantics and action destinations.

## States, interaction and verification

Retain valid receipt, allocation-managed and legacy receipt variants, missing/invalid reference 404, transient error and retry, copy success/manual-copy fallback, and tracking link. Maintain keyboard focus and visible status feedback; no personal data in metadata or browser logs. Avoid adding a streaming loading boundary if it changes a missing reference's 404 status.

Verify with isolated synthetic receipt responses only: valid managed and legacy records, missing/invalid HTTP 404, API failure and retry, keyboard copy feedback, correct totals, tracking destination, noindex/no-referrer, no PII, and responsive screenshots at 320, 375, 390, 768, 1024, 1440 and 1920 px. Inspect reduced-motion and admin isolation; run lint and build. Note untested live data, automated accessibility and performance. No actual order, deployment, or production data changes.


## Implementation and review

Implemented locally with route-scoped styling. Receipt fetching, data projection, tracking link, copy and retry behavior, private-reference metadata and existing business wording remain unchanged.

Lint and standard production build passed. Isolated synthetic receipt tests covered seven widths without page-level overflow, managed and historical pricing states, tracking link, copy feedback, invalid/missing HTTP 404, temporary error, noindex and no-referrer. Mobile and desktop screenshots were reviewed; the desktop action spacing was refined and the browser tests repeated. The synthetic reference is not a customer reference.

Remaining checks: retry recovery, full PII projection against a real isolated API, full keyboard navigation, automated accessibility, performance and separate admin visual comparison. No real orders, deployment or commit.
