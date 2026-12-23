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
