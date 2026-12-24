# Light and dark appearance

## Purpose and route
Provide light and dark appearance across storefront and Admin Portal on existing URLs.

## User stories
Visitors and staff can switch light/dark and return to device-following behavior. Default follows the device; an explicit choice persists on the device.

## Data and API calls
A versioned browser-local theme preference; no personal data and no backend/API changes. Handle storage denial safely.

## Component tree
Root appearance initialization and preference synchronization; labeled appearance control in storefront and admin headers; semantic color roles shared by public and staff surfaces.

## States
System/light/dark choices; initializing; unavailable storage; system changes; cross-tab updates. Existing loading/empty/error/success UI remains readable in both modes.

## Responsive and interaction
Controls are keyboard-accessible and fit mobile/desktop. No layout shift from switch. Nonessential transitions respect reduced motion. Theme is applied before paint where possible; native controls follow the effective color scheme.

## Accessibility
Visible focus, labels, WCAG AA contrast for text/status/control boundaries in both themes. Status is not conveyed by color alone. No forced motion.

## SEO/metadata
No URL, metadata, canonical, indexing or server-data change.

## Acceptance criteria
Default follows OS, manual override persists, system option follows subsequent OS changes, tabs synchronize, and storefront/admin routes use the same preference. Storage failure does not break browsing. Cart, checkout, admin authentication, orders and inventory behavior remain unchanged.

## Test plan
Both themes on public/admin pages, mobile/desktop, form and error states, menus/drawers, reload/cross-tab/system changes, denied storage, no JavaScript, contrast, focus, reduced motion, lint/typecheck/build and isolated end-to-end checkout/staff regression. No production data or orders.
