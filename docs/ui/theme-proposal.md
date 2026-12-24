# Light and dark theme: implementation

Status: user approved implementation. Scope includes storefront and Admin Portal; initial setting follows the device and explicit visitor choices persist.

## Current architecture

The public storefront uses scoped CSS modules with repeated dark palette values across home, catalog, product, cart/drawer, checkout, confirmation, tracking, comparison, navigation, footer and public recovery states. Shared Tailwind colors and global CSS also serve admin and are currently dark. The cart drawer is mounted in a global provider and can be rendered across routes. The header and footer explicitly exclude admin. There is no existing theme preference or switch.

## Approved behavior

Offer a labeled keyboard-accessible theme control. Preserve the visitor's choice between navigation/reloads and apply it before first paint where feasible; handle unavailable browser storage gracefully. If device-default is chosen, respond to system changes until a visitor explicitly selects a theme. Avoid storing personal data. Do not change cart, checkout, APIs, metadata, order processing or content. The approved scope covers both storefront and admin; the initial choice follows the device.

## Design and implementation investigation

Build semantic roles for surfaces, text, borders, actions, focus and success/warning/error in both modes. Keep the approved green identity and verify every effective foreground/background pairing, including buttons, disabled states, forms, product media, menu and dialogs. Map repeated storefront module values to scoped tokens rather than globally inverting colors. The admin retains its separate gold-accented palette with dedicated light and dark semantic roles. Handle native controls and browser color-scheme, route navigation, 404/error, no-JavaScript/blocked-storage fallback, hydration and no-flash initialization. Do not introduce an overlapping theme skill or new library without a specific need and authorization.

## Verification and gate

The approved scope and implementation are recorded in `docs/pages/theme.md`. Test both themes at desktop and mobile, homepage/catalog/product/cart/checkout/confirmation/tracking/comparison, header/menu/search, drawers, loading/error and public 404. Test system preference, persistence, reload, cross-tab synchronization if implemented, keyboard, visible focus, reduced motion, contrast, storage denial and JavaScript fallback. Use synthetic catalog/order records only. Run accessibility checks, build, typecheck, lint and isolated commerce regression; verify admin against its approved scope. Document actual coverage and any limitations in `DESIGN.md` and `docs/PROGRESS.md`. Do not deploy or commit without the applicable authorization.
