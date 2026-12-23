# Phase 10 current UI audit

Scope: source and existing documentation review on 2026-12-23. No redesign or runtime change was made. The rendered site was not inspected, so visual findings describe the implementation rather than a browser screenshot.

## Current storefront

| Area | Existing implementation | Phase 10 implication |
| --- | --- | --- |
| Shell | Shared header/footer in `client/components/storefront-header.tsx`; header links to watches, compare, tracking, cart. Footer is a single compact row. | Expandable navigation and detailed footer need a landing spec. Shared shell affects all public routes. |
| Home `/` | Hero uses first available featured product image or CSS dial fallback. Selected product grid, category links, and comparison/editorial copy follow. | Large real photography is possible. Plan a curated collection from existing product data. No reviews or discount claims in Phase 10. |
| Catalog `/catalog` | Search, brand/category and PKR price filters, featured/newest/price sort, active filter chips, pagination, pending/empty/error states. | Mostly a visual and responsive composition task; preserve URL query behavior. |
| Detail `/products/[slug]` | Photo gallery, verified price/availability, specs, quantity, add to cart, related products, compare. Separate generic CSS watch viewer is explicitly illustrative. | Improve gallery and hierarchy with photos. Existing contract has no variants or reviews. |
| Cart and checkout | Cart drawer/page, current product and delivery-price revalidation; anonymous manual order request and stock reservation at submission. | Preserve conflict recovery, price acknowledgement, and the no-payment message. |
| Confirmation and tracking | Private-reference receipt and tracking routes with customer-safe response fields. | Preserve reference privacy and `noindex` behavior. |
| Admin | Shared UI primitives and Tailwind colors also style staff pages. | Changing global tokens alone would alter admin screens; scope or migrate deliberately after approval. |

## Visual and interaction findings

- Current `DESIGN.md`, Tailwind config, and global CSS use charcoal `#090A0C`, brass `#D7A84B`, serif headings, 4–12 px radii, rounded product media, and filled brass primary buttons. These conflict with the requested black/green, Inter/Geist Mono, square-card, neutral-pill system.
- Home media uses a radial gradient and an illustrated dial fallback. Product detail has a separate CSS 3D illustration. Neither is a model of a real product.
- Existing shared `Button`, `ProductCard`, `Price`, `StatusPanel`, `Dialog`, `Container`, header, footer, and cart drawer provide a component base. Update visual contracts in approved slices while retaining behavior.
- Reduced-motion rules exist globally; the home reveal and watch viewer also have explicit reduced-motion handling. Later photo motion needs touch and reduced-motion fallbacks.
- Current home and catalog include loading, empty, and error handling. Later specs should keep those cases legible.

## Data and policy boundaries

- `shared/src/catalog.ts` exposes product photos, brand/categories, price, availability, descriptions, specs, and related products. It has no review, offer/discount, or variant schema.
- `AGENTS.md` explicitly defers customer reviews and forbids inventing reviews. The owner confirmed no customer reviews in Phase 10.
- The owner replaced exclusive offers with a curated collection using existing product data; make no discount claims.
- The owner confirmed the customer-facing name remains Sevenco Store.
- The owner approved storefront-only theme scope; admin screens must look unchanged.

## Planned sequence and gate

1. Landing page, including shared navigation and footer.
2. Catalog.
3. Product detail.
4. Cart, checkout, and order pages as separate approved sections.
5. Review any missing service/help content after the core route audit, without inventing policies or adding backend features.

For each section: research with citations, ask up to five questions, write `docs/ui/<section>.md` with a wireframe and full states, list licensed asset needs and exact folder paths, offer three headline options, then wait for approval before implementation. No section spec or UI code is part of this audit.
