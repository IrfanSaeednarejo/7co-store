# Watch comparison redesign proposal

Status: proposed for slice review. Route `/compare`; mode: shopping comparison. Inherit the approved storefront direction and preserve the functional specification in `docs/pages/compare.md`.

## Purpose and data

Let a shopper compare up to three selected published watches using current product data. Existing browser storage contains only product slugs; `/api/compare` retrieves current product details. Preserve the three-item limit, selection persistence, data refresh, missing/archived states, noindex metadata, error retry, removal and clear actions. Do not invent specifications, reviews, discounts or availability.

## Composition

```text
Compare watches
Existing explanatory text / Browse watches / Clear comparison
[focusable, horizontally scrollable comparison table]
       product image / product name / detail and remove actions
       brand / price / availability / actual specification rows
```

Use the existing semantic table with column and row headers. Apply storefront-scoped black canvas, flat dark row-label cells, Inter hierarchy and restrained green action/focus accents. Keep products aligned for comparison. On mobile retain a keyboard-focusable horizontal scrolling region; do not squeeze columns until facts become unreadable. Keep 44px actions and a visible focus indicator. No decorative motion.

## States and verification

Retain loading, no selections, failed request and retry, missing or archived selection, absent specification, and populated state. Use synthetic API responses to test add/remove/clear, current prices and availability, missing entries, error and retry, table keyboard scrolling, no page-level overflow, reduced motion, and seven requested viewport widths. Verify admin isolation and run lint/build. Record untested real catalog data, accessibility tooling and performance. No production data, deployments or commits.


## Implementation and review

Implemented locally with route-scoped styles and the existing semantic table and selection logic. Lint and production build passed. Browser tests using intercepted synthetic comparison responses covered seven widths, page-level overflow, missing selection, keyboard focus and horizontal scrolling, removal, clear, and error retry. Mobile and desktop screenshots were inspected. The first mobile capture exposed collapsed row labels; a minimum width and mobile scroll hint were added, then the checks were repeated.

The fixtures contained no photography and did not exercise the real catalog API or adding a fourth product. Automated accessibility, full assistive-technology review, performance and a separate admin visual comparison remain unverified. No deployment or commit.
