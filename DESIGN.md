# Phase 10 storefront design system

Status: Phase 10 direction approved; the listed storefront slices are implemented locally and undergoing refinement and regression review. The homepage refinement is implemented locally and approved; the independent finish verdict covered only its loading reservation. See `docs/ui/homepage-refinement.md`. These tokens apply to the customer storefront only. Admin screens must retain their current appearance. Existing routes, data contracts, and order flow remain authoritative. See [the UI audit](docs/ui/audit.md) and [navbar evidence](docs/ui/navbar.md).

## Direction and source

Sevenco Store is the confirmed customer-facing name. Use a dark, precise visual language with large real watch photographs, generous space, restrained motion, and short factual copy. Do not copy Neon logos, illustrations, text, or code.

Neon's [brand page](https://neon.com/brand) is the owner's reference for the palette, grey surfaces, and fonts. The page text available to this audit explicitly exposes `#34D59A`, `#000000`, and `#E4F1EB`; the owner supplied the grey values, Inter, and Geist Mono as additional details from that page. All values below are approved Sevenco Store tokens, regardless of how Neon publishes them.

## Color tokens

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Canvas | `canvas` | `#000000` | Page background |
| Raised | `surface` | `#131415` | Cards, menus, footer panels |
| Hover | `surface-hover` | `#242628` | Hover and active surface feedback |
| Divider | `divider` | `#303236` | Section rules |
| Border | `border` | `#494B50` | 1 px decorative panel edges |
| Control border | `control-border` | `#6B6E75` | Inputs and outlined controls |
| Primary text | `text-primary` | `#E4F1EB` | Headings, body, key values |
| Secondary text | `text-secondary` | `#C9CBCF` | Supporting copy and labels |
| Accent | `accent` | `#34D59A` | Links, focus, small markers, limited accent CTA |
| Error | `error` | `#FF7A85` | Error text and icons on dark surfaces |
| Warning | `warning` | `#F5C76B` | Warning text and icons on dark surfaces |

Use accent sparingly. No large green regions or green gradients. A primary action is an off-white pill with dark text; reserve the green pill for one high-priority accent action in a view when justified. On dark surfaces, green is for text or small marks. Keep `border` for decorative panel edges and `control-border` for inputs and outlined controls. Error, warning, and success treatments need legible text plus an icon or label; do not rely on green to mean both brand accent and success. Calculated contrast against `canvas` / `surface`: error 8.37:1 / 7.36:1, warning 13.26:1 / 11.65:1, and control border 4.11:1 / 3.61:1. These meet WCAG AA normal-text contrast for the two status colors and 3:1 non-text control boundary contrast. Verify actual pairings and states during implementation.

## Typography

- Inter for headings, body, controls, and navigation. Heading weight 500, sentence case, tracking approximately `-0.025em` to `-0.04em` at display sizes. Body weight 400; labels may use 500.
- Geist Mono for specifications, product references, prices, counts, and order references. Use tabular numerals for prices and totals. Do not use monospace for long paragraphs.
- Starting scale: 12, 14, 16, 20, 24, 32, 48, 64 px; responsive display sizes via `clamp()`. Keep body text at least 16 px where practical and line height around 1.5.
- Load fonts with a local or framework-managed source after confirming their license and files in the relevant section asset plan. Keep system sans and monospace fallbacks. Font delivery must not block readable content.

## Space, grid, and shape

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 px. Use generous section spacing, reduced on narrow screens.
- Content width: retain the existing 1440 px maximum as a starting point; check text line length and photo composition per section.
- Cards and panels: flat `surface`, square corners, 1 px `border`. Use `divider` between content rows. No decorative card shadows.
- Primary and accent buttons: full pill radius, at least 44 px tall and wide. Input and utility control shape should be resolved consistently when the first section is specified.
- Product images should dominate the space, preserve the watch silhouette, and avoid crops that hide product details. Use consistent image ratios within a grid.

## Shared component contract

This is a component plan, not a change to the existing component API.

| Component | Planned role and behavior |
| --- | --- |
| `StorefrontHeader` | Store navigation, active route, cart access; expandable menu only after landing spec approval. Keyboard operable with clear open state and Escape handling. |
| `StorefrontFooter` | Navigation and factual service information, with no unsupported promises. |
| `Container` / `Section` | Consistent content width, responsive gutters, section rhythm, heading hierarchy. |
| `Button` / `TextLink` | Neutral pill primary, limited green accent pill, outlined secondary, visible focus, pending and disabled states. |
| `ProductCard` | Real photo, verified name, price, availability, and working navigation. |
| `Price` / `SpecRow` / `Reference` | PKR and product facts in Geist Mono, wrapping safely on mobile. |
| `StatusPanel` / `Skeleton` | Clear loading, empty, error, retry, and success messaging without fabricated facts. |
| `Dialog` / `CartDrawer` | Dialog semantics, focus management, Escape/close, non-obscuring mobile layout. |
| `ProductGallery` | Photo selection and explicit zoom; alternate view only where real photographs exist. |

Preserve the existing anonymous manual order request, delivery pricing, cart verification, availability checks and private tracking. Shared primitives currently serve admin screens too; any later token change must be scoped so staff functionality and contrast remain sound.

## Motion and imagery

- Motion tokens: quick 120 ms for hover/press, standard 200–240 ms for expand/drawer, deliberate 300–420 ms for image transitions. Use opacity and transform without delaying an action.
- CSS perspective tilt/parallax is an optional pointer-only enhancement on real photographs. Limit tilt, avoid watch-detail distortion, disable on touch/mobile and `prefers-reduced-motion`, and retain a static image without JavaScript.
- Zoom is an explicit control and must work by keyboard and touch. Lazy-load below-fold media; prioritize only the first visible hero/product image.
- A generic CSS watch viewer already exists on the detail route. It is labeled illustrative and must never imply a true 3D model of the listed product. React Three Fiber is not planned without a concrete, approved use and suitable assets.

## Content integrity and scope

- Use only verified product names, prices, images, specifications, availability, and policy text from existing data or owner-approved copy.
- Never create fictitious reviews, discounts, stock counts, warranty, authenticity, shipping speed, or scarcity claims. Mark mock content visibly as a placeholder in specifications, never as live shopper proof.
- No customer reviews in Phase 10. Replace the earlier exclusive-offers concept with a curated collection drawn from existing product data, without discount claims. Current catalog contracts expose no review, discount/offer, or product-variant fields. Variant UI would require a separately flagged backend scope before implementation; no backend change is authorized by this document.
- Keep `/`, `/catalog`, `/products/[slug]`, `/cart`, `/checkout`, `/order-confirmation/[reference]` and tracking routes intact. Section specs will define page composition and responsive states one section at a time.

## Accessibility and quality gate

Use semantic landmarks and headings, accessible names, 44 px targets, visible keyboard focus, AA contrast, useful product alt text, and status announcements. Respect reduced motion in every nonessential effect. At each approved section, verify desktop and mobile rendering, keyboard behavior, supported states, and the build using `docs/TESTING.md` and the relevant page spec.


## Implemented surfaces and outstanding work

The storefront header, footer, homepage, catalog, product detail, cart, checkout, confirmation, tracking, and public recovery surfaces have scoped local implementations. See `docs/ui/storefront-inventory.md` for routes and data dependencies. The independent critique and subsequent product-led homepage refinement are recorded separately; real photography and whole-surface visual quality still need review. No claim of finished visual quality or production readiness follows from this document.

The storefront now uses semantic runtime color tokens for light and dark surfaces, text, actions and status; the Admin Portal retains a separate gold-accented set. A shared System/Light/Dark preference follows the device by default and is saved locally when explicitly selected. Appearance controls are in the storefront navigation and footer and in the admin header. Self-hosted Inter font declarations remain in scoped CSS modules. Geist Mono was part of the approved direction, but no separate Geist Mono asset was installed for these slices; existing system monospace fallbacks remain. Actual product imagery comes from the catalog. Hero, listing, and related-product image failures use explicit unavailable fallbacks; cart and gallery have their own existing handling.

Local motion uses short CSS color and image feedback, no scroll hijacking, and reduced-motion overrides. Full accessibility, real-user Core Web Vitals, real image delivery, and authenticated admin visual comparison remain outstanding.

## Appearance behavior

The root initializes the effective color scheme before hydration when browser scripting is available. The System option follows changes in device preference; explicit choices persist in local storage and synchronize between tabs. When storage is unavailable, changes apply for the current visit. With JavaScript disabled, CSS follows the device preference. Storefront green and admin gold remain distinct, with semantic light and dark colors for text, surfaces, focus, actions and status. See `docs/pages/theme.md` for the scope and test plan.

## Storefront navigation redesign (Phase 1 review)
The header uses a centered Sevenco text wordmark, a solid light surface and a full-height warm neutral browsing dialog. Navigation colors and focus styles are scoped to the storefront header; the existing dark green footer remains independently scoped. Further shared system decisions are subject to later page approvals.
