# Cart and drawer redesign proposal

Status: proposed for slice review. Surfaces: `/cart` and the existing storefront cart drawer. Mode: shopping/task completion. Inherit the approved storefront-only direction in `DESIGN.md`; preserve the existing behavior documented in `docs/pages/cart.md`. Admin routes and shared global tokens remain unchanged.

## Purpose and data

Help shoppers review local cart lines, confirm current availability and prices, and move to anonymous checkout. Cart state uses the existing browser storage format. Current product data is checked through bounded `POST /api/cart/verify` batches; delivery pricing uses `/api/delivery-pricing`. The order API remains authoritative at submission. Preserve price acknowledgements, unavailable/missing/error states, quantity limits, subtotal exclusions and the exact conditions for displaying checkout. Do not introduce variants, payment, discounts, guarantees or estimated shipping promises not supported by data.

## Proposed composition

```text
Desktop cart: Watches / Cart
              Your cart
              [items, quantity update, remove]  [subtotal / delivery / total]
                                                 [checkout / shopping / refresh]
Mobile cart:  heading / stacked items / full-width summary and actions
Drawer:       heading + close / independently scrollable contents
              summary with checkout access and continue shopping
```

Use the black canvas, Inter hierarchy, dark flat summary surface and neutral primary action established on the storefront. Product imagery remains real catalog imagery with a neutral fallback. At mobile sizes, preserve readable labels and 44px action targets; avoid sticky elements obscuring items or validation. If a persistent drawer summary cannot be implemented while preserving focus, scrolling and all status messages, retain normal scrolling and ensure checkout is easy to reach; do not hide warnings.

## Behavior and states

Preserve storage loading, unavailable, corrupt and reset states; empty cart; checking and verification failures; missing or unavailable items; over-limit quantities; changed prices requiring explicit acceptance; delivery quote loading/error; and current subtotal/total presentation. Preserve item updates, removal, focus after removal, browser persistence, drawer focus trap, Escape and focus restoration. Drawer must remain scrollable on short screens and work with reduced motion. Links continue to existing catalog, cart and checkout routes. Continue to mark `/cart` noindex. No mock or placeholder data ships to customers.

## Isolation and scope

`CartContents` serves both the page and shared drawer. Apply a scoped storefront cart wrapper and drawer-specific styles, without changing global `Button`, `Price`, `StatusPanel`, provider contracts, shared state or admin UI. Because the provider is mounted globally, verify the drawer cannot alter admin appearance. No new libraries or assets are required.

## Acceptance and verification

Use an isolated synthetic API and browser storage: empty, one and multiple items; update/remove/persistence; changed price acceptance; unavailable/over-limit/error; delivery quote failure; subtotal and checkout eligibility; drawer keyboard trap, Escape, return focus and short-viewport scroll; mobile and desktop layouts. Inspect 320, 375, 390, 768, 1024, 1440 and 1920 px, reduced motion, and admin separately. Run lint, typecheck/build and applicable cart/checkout regressions. Clearly report untested real API, accessibility, assistive technology and performance. Preserve all production-release gates; no real orders, deployment or data changes.

## Implementation and review

Implemented locally after approval. The page and drawer use scoped styling; the drawer style class is omitted on `/admin` and `/admin/*`. Cart state, verification, pricing, checkout eligibility and provider behavior were not changed. The summary remains in normal drawer scroll flow; no sticky element obscures messages.

Lint and production build (including TypeScript) passed. Browser checks with intercepted synthetic verification and delivery responses covered seven widths and no page-level overflow; quantity update and persistence after reload; removal and empty cart; drawer opening, Escape and focus return; changed price acceptance; unavailable product and failed verification blocking checkout. A check confirmed the storefront drawer class is absent on `/admin/login`. [Mobile cart](screenshots/cart-390.png), [desktop cart](screenshots/cart-1440.png) and [mobile drawer](screenshots/cart-drawer-390.png) captures were inspected. The fixture used no product photo.

Remaining limitations: no real API or live imagery, multi-item and short-height drawer scrolling, delivery failure, storage failure, over-limit, full keyboard trap, automated accessibility, performance, or before/after admin visual comparison were tested in this pass. No real checkout, deployment or commit occurred.
