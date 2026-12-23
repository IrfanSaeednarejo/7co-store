# Product detail redesign proposal

Status: proposed for slice review. Route `/products/[slug]`; mode: shopping/decision. Inherit `DESIGN.md` storefront direction. `docs/pages/product-detail.md` remains the functional specification; this proposal clarifies the redesign and does not authorize a backend or business-rule change.

## Purpose, data and scope

Let a shopper inspect a published watch and add a permitted quantity to the existing cart. The existing `GET /api/v1/products/:slug` supplies the product ID, images and alt text, price in integer paisa, availability and quantity limit, brand, categories, description, specifications and related products. The server's availability remains authoritative. Unknown/inactive products continue to return the existing not-found behavior; failed requests retain a retry and catalog link. Metadata, canonical URL, Open Graph and Product JSON-LD continue to use actual product data.

Existing functionality includes ordered gallery photos, previous/next, thumbnail selection, touch swipe, enlargement dialog, illustrative generic watch viewer, comparison selection, quantity validation, add-to-cart and drawer, specification disclosure and related products. Preserve these, including the viewer's explicit illustrative label; do not represent it as a real model. Product variants, reviews, discounts and Buy Now are unsupported and are omitted. Do not invent policy or delivery promises.

## Proposed composition

```text
Desktop: Watches / product name
         [large real product image]     brand
         [gallery controls + thumbs]    product name
         [illustrative viewer]          PKR price / availability
                                        description / compare
                                        quantity / Add to cart
                                        categories / description / specs
         [related watches: aligned product cards]
Mobile:  breadcrumb / product image and controls
         brand / name / price / availability / compare
         quantity / Add to cart / detail and specifications
         related watches
```

Use black canvas, dark neutral media surfaces, accessible green focus/selected accents, locally licensed Inter, clear product typography and restrained controls. Preserve real image proportions with `object-fit: contain`; do not crop away watch details. Keep purchase actions in normal flow on mobile; no sticky bar is needed for this slice. Maintain meaningful image fallbacks and a layout that does not depend on motion.

## States and interactions

Gallery: show a labeled fallback for missing or failed photos; thumbnails expose selected state, buttons work by keyboard, swipe avoids intercepting vertical scroll, enlargement traps focus and restores it on close. Do not delay image access. Quantity: preserve existing bounds and validation, unavailable disabled state, status announcement, storage-error message, cart handoff and revalidation. Retain actual descriptions and specs only when present. Related section is omitted when empty. Loading should reserve approximate media and summary dimensions; error includes a useful recovery action and no internal details. Reduced motion disables nonessential transitions. Preserve all existing product SEO and structured-data content.

## Assets and dependencies

Use existing Cloudinary media from product records; no new photography, fabricated product visual, 3D model, library or API is proposed. Inter is available under `client/public/fonts/inter/` with a license. Shared UI components are also used by admin; style any existing components only inside a product-page wrapper.

## Acceptance and verification

Verify 320, 375, 390, 768, 1024, 1440 and 1920 CSS px with synthetic products including long names, one/multiple/missing/broken images, no specs, unavailable product and quantity limits. Verify keyboard and touch gallery, enlargement focus, comparison, invalid quantity, add-to-cart and drawer, failure/retry, unknown slug, metadata and JSON-LD. Inspect screenshots, test reduced motion and no overflow, run lint, strict build and applicable regression checks. Use an isolated API; never create real orders. Record limitations for real photography, automated accessibility, performance and admin visual comparison. Previous catalog data-correctness and admin checks remain open independently.

## Implementation and review

Implemented locally after approval. Gallery precedes the summary on mobile; desktop keeps a two-column layout. The existing illustrative viewer is retained after the product information, with its disclaimer. Product CSS is scoped to the route; the gallery, purchase logic, data contracts and metadata implementation remain intact.

Lint and production build (including TypeScript) passed. Against an isolated synthetic API, the production-mode browser run checked seven widths for horizontal overflow and page errors, gallery next, enlargement and Escape focus return, browser quantity limit, add-to-cart drawer opening, unavailable button, API error state and a missing product's HTTP 404. [Mobile](screenshots/product-390.png) and [desktop](screenshots/product-1440.png) captures were visually inspected. Images in these captures are synthetic one-pixel placeholders, not product photography.

A proposed route-level loading skeleton was removed after testing showed it caused a streamed missing product to return HTTP 200 instead of 404. Preserving 404 takes priority; there is no new product loading skeleton. Remaining checks include touch swipe, long names and missing/broken image states, related products, actual cart revalidation, live imagery, structured data verification, automated accessibility, performance and an admin visual comparison. No deployment or commit.
