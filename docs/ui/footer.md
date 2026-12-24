# Storefront footer redesign proposal

Status: proposed for slice review. Shared customer-facing footer on public routes; admin routes remain excluded. Mode: navigation. Retain the approved storefront direction and the current real destinations.

## Purpose and content

Provide consistent ways to return home and reach watch discovery, comparison, cart and order tracking. Existing destinations are `/`, `/catalog`, `/compare`, `/cart` and `/track-order`. No verified contact details, social links, policies, newsletter or service guarantees were found in the current footer; do not invent them or add dead links.

## Composition

```text
Desktop: Sevenco Store       Shop: Watches / Compare       Orders: Cart / Track order
Mobile:  Sevenco Store
         Shop              Orders
         Watches           Cart
         Compare           Track order
```

Use the black/dark storefront palette, locally licensed Inter, clear group labels, generous spacing and one divider. Keep all links visible and at least 44px tall. On narrow screens groups may stack if necessary. Focus is visible; hover feedback is brief and reduced motion is immediate. Preserve the existing public-only condition, navigation destinations and accessible footer landmark. Do not apply styles to admin or shared global tokens.

## States and verification

Test every destination, keyboard focus and navigation, 320, 375, 390, 768, 1024, 1440 and 1920px without clipping or page overflow, reduced motion, and admin login absence. Run lint/build and inspect mobile/desktop captures. Record limitations including real catalog, accessibility tools, admin before/after comparison and performance. No deployment or commit.

Public error routes and any additional supporting content are separate slices; do not change admin error boundaries or invent policy pages here.


## Implementation and review

Implemented locally using the existing destinations and storefront-only footer component. Lint and production build passed. Browser checks covered seven widths without page-level overflow, all five link destinations and minimum 44px link heights, keyboard focus and navigation to catalog, and absence of the footer on admin login. Mobile and desktop footer screenshots were visually inspected.

The check verifies admin footer exclusion but is not a complete before/after admin visual comparison. Automated accessibility, screen-reader, performance, and live catalog checks remain open. No deployment or commit.

## Reference adaptation approved 2026-12-24

The owner approved a three-band adaptation using the current public navigation and appearance control. The footer stays dark regardless of the chosen site theme. No verified store contacts, social profiles, supported payment methods, dedicated policy pages, cookie control or newsletter endpoint are available; omit those items and do not simulate subscription success. The approved implementation is necessarily sparser than the reference. The footer retains local Inter, responsive desktop/tablet/mobile layout, visible focus and reduced-motion support.

Local lint, typecheck and build passed. Chrome checked all existing footer destinations, minimum link heights, dark footer and select in both themes, no page overflow or runtime errors, focus, reduced motion and admin exclusion. Full-page screenshots at 1440, 768 and 375 px in both themes are stored in `docs/ui/screenshots/footer-redesign/`. Screen-reader and physical-device testing remain open.

## Sample content revision (2026-12-24)

The owner authorized sample content for the footer, superseding the earlier omission of example contact details. Example address, contact details and hours are labeled for replacement before launch. The newsletter is disabled until a real endpoint and privacy policy are available; social and policy labels do not pretend to be working links. Lint, typecheck and build passed, with six refreshed local viewport/theme captures and overflow checks. Screen-reader and physical-device review remain open.

## Comparison retired (2026-12-24)

The comparison link and route were removed at the owner's request. Earlier footer compositions and review results are historical.
