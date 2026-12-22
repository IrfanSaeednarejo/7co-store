# Cart page and drawer

Phase 8: Verification uses bounded 20-product batches through `POST /api/cart/verify` and `POST /api/v1/products/verify`. Large carts are checked in sequential batches. The response contains public current price, availability, quantity limit and image data. Checkout remains the transactional authority.

Phase 5: Both cart surfaces fetch the public delivery quote and show merchandise subtotal, once-per-order Pakistan delivery fee and estimated total only when every item is valid and current. Missing pricing blocks checkout navigation and offers refresh. A zero configured fee displays as free. Current product price acknowledgement and inventory availability remain in force.

## Purpose and routes
Let shoppers review, change, and remove items before checkout. Page route: `/cart`; `CartDrawer` is a shared overlay available from public pages.

## User stories
- Review quantities and current PKR subtotal, update/remove items, and continue to catalog or checkout.
- Open and close the drawer without losing the prior page context.

## Data and API
Cart line IDs, quantity, and last-seen price are stored locally in the browser; no customer account is created. Revalidate current product name, price, and availability through `GET /api/v1/products/:slug` (batched endpoint is a Gate 1 API consideration) before checkout. Never trust client totals.

## Component tree
`CartDrawer (dialog, heading, close) → CartLine[] → QuantityControl/RemoveButton → Subtotal → ContinueShopping/Checkout`; `/cart` reuses lines and summary in page layout.

## States
- Loading: line skeletons while current catalog data is revalidated.
- Empty: clear message and continue-shopping link; no checkout action.
- Error: preserve cart and indicate unavailable/stale item with retry/remove options.
- Success: current line details, quantities, subtotal, and checkout CTA.

## Responsive behavior
Desktop drawer enters from the right and is capped at a readable width. Mobile drawer is full-height/full-screen; cart page uses stacked lines and a non-obscuring summary.

## Interactions and motion
Cart icon opens drawer; Escape/close restores focus; quantity/removal updates totals. Use `standard` 220 ms drawer and `fast` 120 ms item feedback. Reduced motion disables drawer travel and uses immediate state changes.

## Accessibility and SEO
Drawer is an accessible modal dialog with inert background, focus trap, labelled controls, and live subtotal. `/cart` is `noindex`; focus returns to opener after close.

## Acceptance criteria
- Cart persists across reloads on the same browser and can be emptied.
- Stale prices or unavailable items are surfaced before checkout; totals are recalculated by the server at order submission.
- Drawer and page support keyboard and mobile use.

## Test plan
Test empty/full carts, persistence, add/update/remove, stale availability/price, drawer focus/escape/restore, subtotal accuracy, and mobile overflow.

## Current implementation
The cart opens after a watch is added or from the header. It checks product details when opened and exposes a refresh action. It preserves unresolved items for review and displays a subtotal for verified, available quantities at current prices. The shopper can acknowledge a changed price independently of a quantity change. Checkout navigation will be added with the checkout slice.
