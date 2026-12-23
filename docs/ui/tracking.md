# Order tracking redesign proposal

Status: proposed for slice review. Routes: `/track-order` and `/track-order/[reference]`. Mode: task completion and status reading. Inherit the approved storefront visual direction and preserve `docs/pages/track-order.md`, the actual status model and privacy requirements.

## Purpose and data

Allow a shopper to enter a private reference and read only the existing public tracking projection: request status, item/pricing snapshot and, if present, shipment status, approved courier information, event times and returned-unit count. Data comes from `GET /api/v1/orders/tracking/:reference`. Preserve strict reference validation, no-store requests, noindex/nofollow, no-referrer, unknown-reference 404 and copyable tracking link. Never add customer contact/address, internal identifiers, staff notes, inferred delivery dates or statuses.

## Composition

```text
Entry:  Track order / private-reference explanation
        [labeled reference input] [View progress] / validation
Detail: Track another order / Order progress
        [selectable private reference + copy link]
        request status
        [shipment status and real event list]
        [accepted items and total]
```

Use a single readable column, black canvas, Inter typography, dark shipment surface, clear text labels and restrained green focus/action accents. References, courier values and long product names wrap at small widths. Display only existing events in their supplied order; do not invent completed stages or a progress timeline. Preserve the existing legacy/no-shipment and return-review explanations. No essential animation; reduced motion remains immediate.

## States and behavior

Retain entry validation and keyboard submission, invalid/unknown reference 404, temporary API failure message, current shipment, no shipment, delivery failure and return information. The current detail error state asks the customer to try again later and does not have an automatic retry control; keep behavior unless separately approved. Copy link retains success/fallback feedback. No account, public lookup, status mutation, or tracking-number prediction is added.

## Verification

Use synthetic responses on an isolated local API: valid entry, invalid format, unknown 404, service error, legacy/no-shipment, shipment events, returns, copy feedback, long values and correct totals. Test keyboard and focus, seven requested widths, reduced motion, noindex/no-referrer/no-store behavior and privacy projection. Verify admin separately and run lint/build. Record gaps for live data, full assistive-technology review and performance. No production data, orders, deployments or commits.


## Implementation and review

Implemented locally with route-scoped styles for entry and detail. Validation, privacy, tracking data, copy behavior and status rendering were not changed. Lint and production build (including TypeScript) passed. An isolated synthetic API browser run checked seven widths for horizontal overflow, reference validation and keyboard submit, copy feedback, event and returned-unit display, legacy no-shipment state, invalid/unknown HTTP 404, API error, noindex and no-referrer. Mobile entry and detail screenshots were inspected.

The test used synthetic references and records. Full server privacy projection, actual courier data, complete keyboard and assistive-technology testing, automated accessibility, performance and an admin visual comparison remain unverified. The service-error page retains its existing instruction to try again later. No production data, deployment or commit.
