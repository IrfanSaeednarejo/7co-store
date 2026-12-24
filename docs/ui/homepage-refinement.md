# Homepage art-direction refinement proposal

Status: implemented locally and slice approved; remaining verification is recorded below. This is a revision to the approved homepage slice, not a claim that the redesign is complete. Retain the approved black/dark storefront palette, Inter, existing routes and live catalog contracts.

## Problem

The independent critique found that the current split hero and generic text/grid rhythm do not establish a distinctive product-specific visual identity. The fallback also occupies a large area on mobile when no real image is available, and the hero product repeats immediately in the product grid. Use real product material and accurate prices only; do not invent curation labels, product facts or marketing claims.

## Proposed direction: the watch as the first decision

Build the opening around a real available product image and its actual name, price and availability, with the existing watch-store introduction and a prominent catalog action. Instead of a generic decorative panel, use a compact, editorial product presentation: one photograph occupies the main visual field; a grounded caption names the exact product and leads to its detail page. Use carefully aligned type and product metadata to express precision without decorative clocks, fake marks, gradients or invented brand history. Product content must remain understandable without motion.

```text
Desktop: [store introduction + browse] [large authentic product image]
                                      [actual product / PKR / availability / view]
Mobile:  introduction + browse
         [product image]
         actual product / PKR / availability / view
         selected watches excluding the lead product
```

When no usable product image exists, keep the introduction and catalog action prominent and replace the oversized decorative fallback with a compact factual discovery state. During loading, reserve space and do not block content. On an image failure, display the existing explicit unavailable fallback and retain the actual product link. If excluding the lead would leave no other products, avoid presenting an empty product section as an error: show a truthful catalog action rather than inventing recommendations. Maintain independent category and product errors, actual availability, metadata and accessible focus. Keep category links based on real taxonomy; do not invent images.

## Responsive and motion

Use a deliberate editorial hierarchy at desktop, and a compact image-first merchandising block after the primary CTA on mobile. No sticky overlay or auto-rotation. Keep focus states visible, text and product details readable, and image transitions optional and reduced-motion safe. Size image containers to avoid shifts; no fabricated lifestyle assets or 3D models.

## Verification and gate

Prototype using synthetic fixtures first: zero, one, and six products; with/without/broken imagery; available/unavailable lead; categories empty or long; independent API failures. Confirm no duplicate lead item, correct PKR and availability, working links, image alt/fallback, keyboard and reduced motion, seven specified viewport widths, no overflow, no admin changes, lint/build and before/after lab measurements. Compare actual licensed product imagery only in an authorized safe environment. Document limitations and conduct the finish critique before considering the homepage complete.


## Implementation and review

The hero selects the first featured product that is both available and has an image. Its actual name, price and availability are displayed with a detail link; the selected grid excludes that same product. An unavailable or image-free product is never selected as the lead. A single lead leaves a factual catalog prompt. The no-image state uses a compact discovery panel. Failed hero images retain their product link and show an explicit fallback. A dedicated loading reservation and homepage-only Inter preload were added.

Lint and standard production build passed. Isolated synthetic browser tests covered seven viewport widths; six, one and zero products; no-image and unavailable products; broken hero image; independent product/category errors; long text at 320px; lead price and destination; no duplicate lead; reduced motion; and page-level overflow. The populated 390px axe-core scan reported no violations or incomplete checks after a label mismatch was fixed. Images were one-pixel synthetic placeholders, not real product photography.

In single local unthrottled runs, the six-product sample reported layout-shift sums of 0 at 390px and 0.00023 at 1440px; the empty 390px sample reported 0. A 1.5-second delayed six-product response reported 0 at 390px after the loading reservation. These are preliminary observations, not field Core Web Vitals or proof across all network and content conditions. The prior empty-catalog measurements in `design-critique.md` used different local conditions and are not a controlled before/after comparison.

Independent finish review initially requested a loading-reservation fix. After the fix, its verdict was **ship for that finding only**. It noted that unusually long captions and responses resolving to the shorter empty/error fallback may still shift, and synthetic images do not establish real photography quality. No whole-surface design sign-off is claimed. Real imagery, full keyboard/touch and screen-reader review, full commerce regression, performance under throttling, and authenticated admin visual comparison remain open. No deployment or commit.
