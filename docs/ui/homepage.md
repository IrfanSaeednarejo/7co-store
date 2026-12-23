# Homepage redesign proposal

Status: proposed for slice review; no homepage implementation approved. Route: `/`. Mode: persuade. This proposal inherits the approved storefront-only direction in `DESIGN.md` and the existing navbar.

## Purpose and content

Help a shopper recognize a watch store, enter the catalog, and inspect actual products. Preserve the name Sevenco Store, anonymous manual order requests, existing URLs and metadata. Product truth comes from `GET /api/v1/products?sort=featured&pageSize=6`; categories come from `GET /api/v1/categories`. Fetches remain independent, validated, and server-rendered. Do not claim popularity, guarantees, discounts, or product attributes unsupported by data.

## Proposed composition

```text
Desktop: [headline / browse watches] [real product photograph + product link]
         [Selected watches                          View all]
         [aligned real product cards, up to six               ]
         [Browse by category: real category links             ]
         [Compare watches: factual explanation and link       ]
Mobile:  headline + CTA / image / products (two columns if legible)
         / category links / comparison prompt
```

Use the existing first featured product with an image as hero media, linked to its own detail page. If none exists, use an intentional typographic fallback without suggesting a real product. Keep categories text-led because the existing category contract has no image. Do not repeat the same products in invented recommendation sections. Preserve catalog and product navigation, pricing and availability, and existing comparison behavior. Footer is a separate slice; retain its existing functionality here.

Headline options, subject to review: “Find the watch for your day.”; “A closer look at your next watch.”; “Explore watches at Sevenco Store.” Supporting copy must remain factual.

## States and interaction

Reserve hero and grid dimensions during loading. Show product and category failures independently with retry; show a clear empty product message and omit an empty category list. Images use existing alt text and a clear unavailable state. Image interaction uses restrained transform or opacity only; no delayed content, autoplay, 3D claims, scroll hijacking, or motion for reduced-motion users. Provide keyboard-visible focus and minimum 44 px action targets. Retain semantic headings, landmarks, canonical and existing metadata.

## Assets and dependencies

Product imagery is supplied by the existing catalog/Cloudinary records; no real product photography is bundled in `client/public`. Do not add stock photos or invented product representations. Inter is available at `client/public/fonts/inter/InterVariable.woff2` with its license. No new dependency is required for this slice. Missing brand photography or factual brand story should result in omission, not invented content.

## Research and rationale

Baymard's ecommerce research stresses that navigation and product discovery must help shoppers understand the range; use clear category links and a visible route to the catalog: https://baymard.com/blog/ecommerce-ux-best-practices. Its search guidance supports discoverable, identifiable search: https://baymard.com/blog/search-bar-ui. Its checkout guidance emphasizes guest checkout and clarity: https://baymard.com/blog/checkout-flow-ux-optimization. Checkout remains outside this slice.

## Acceptance and verification

Inspect at 320, 375, 390, 768, 1024, 1440 and 1920 CSS px; test keyboard navigation, reduced motion, success, empty, product failure, category failure and image fallback. Verify CTA and each rendered product/category link, no overflow, meaningful focus, metadata, and admin isolation. Run appropriate lint, typecheck and build. Use synthetic local data only for tests and identify any unavailable live-data or visual checks. Record the design critique and screenshot evidence before the next gate.

## Remaining design work

The Impeccable context launcher failed in this environment; its replacement-world direction exercise and finish review have not been completed. This document is a reviewable scope proposal, not a claim that visual exploration or browser verification is complete.

## Implementation review

Implemented locally after proposal approval. The home route uses the existing catalog reads and comparison link; homepage styles and font are scoped to the page. Existing APIs, admin and checkout were not edited. The hero falls back to a typographic treatment when there is no product photo. Categories without images remain text links. No additional dependency was installed.

`npm run lint` and `npm run build` passed (the latter includes Next's TypeScript check). A local built-server Playwright pass at 320, 375, 390, 768, 1024, 1440 and 1920 CSS px checked the heading, catalog CTA, page errors, and page-level horizontal overflow with reduced motion enabled. The captures showed an empty catalog: see [mobile](screenshots/homepage-390.png) and [desktop](screenshots/homepage-1440.png). Both were visually inspected; spacing, text, CTA and fallback fit were reviewed. The run did not verify populated data, image delivery, independent error recovery, keyboard interaction, accessibility tooling, performance, or an admin visual comparison. Those checks remain required before treating the slice as fully verified.

The Impeccable context launcher was unavailable in the sandbox, so no automated finish review was performed. No deployment or commit.

## Additional verification

An isolated synthetic API browser run covered populated mobile and desktop, product/category/compare destinations, image alt text, keyboard entry, reduced-motion setting, empty catalog and simultaneous API errors. The image response was a one-pixel synthetic placeholder, not real product photography. The captured populated views exposed old gold comparison accents; these were corrected with homepage-scoped styles. A click on the existing retry control did not reach the expected recovered state within the local test timeout; a fresh browser reload did. The reason remains unconfirmed, and retry recovery remains an open issue. No real data or database was used.

Production-mode follow-up: the existing homepage retry control successfully recovered from synthetic API failure to an empty state. The earlier timeout occurred during a development-mode run whose hot-reload websocket failed; this does not establish the cause of that timeout.
