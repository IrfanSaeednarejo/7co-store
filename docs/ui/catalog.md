# Catalog redesign proposal

Status: proposed for review. Route `/catalog`; mode: shopping/discovery. Inherit the approved storefront-only visual direction; admin styling and shared behavior remain unchanged. See `docs/pages/catalog.md` for the full existing functional specification.

## Purpose and existing behavior

Help shoppers search, filter, compare and inspect published watches. Existing URL parameters encode search, brand, category, minimum/maximum PKR price, sort and page. Preserve search submission, sorting, pagination, filter validation and browser history. Product data comes from `/api/v1/products`, category and brand data from their existing endpoints. Cards show actual image, name, price, availability and existing comparison control. No fabricated product facts, images, ratings, variants, offers, availability or counts.

## Composition

```text
Desktop: Home / Watches
         Watches                           result count
         Search [____________] [Search]    Sort [________]
         Filters (category, brand, price) | applied filters / clear
                                          | aligned product grid
                                          | pagination
Mobile:  Home / Watches
         Watches / count
         Search / sort / Filters button
         applied filters / clear
         two-column grid when readable, otherwise one column
         pagination
```

Use the black and dark surface system, clear Inter hierarchy, square image areas and restrained green focus/interactive accents. Preserve a recognizable, comparable product grid. Mobile filtering retains the existing accessible dialog and explicit apply action. Keep filter and sort controls available when results are empty or pending. Loading placeholders follow product-card dimensions; errors explain recovery, independent taxonomy failures remain visible, and invalid URL parameters retain the existing safe handling.

## Interactions and states

Preserve native labeled search and select controls, keyboard operation, focus containment and restoration, URL-backed filters and applied chips, clear filters, pending state, accurate results and pagination. Images retain descriptive catalog alt text and real aspect ratios; fallback is clearly labeled. Motion is limited to short CSS feedback; reduced motion disables nonessential movement. Do not add autocomplete, wishlist, quick-add, or infinite scroll. Maintain existing metadata and canonical/indexing behavior.

## Assets and evidence

Use only existing catalog/Cloudinary media; category records have no image. Existing local Inter font license is in `client/public/fonts/inter/LICENSE.txt`. No additional dependency is proposed. Baymard's [ecommerce research](https://baymard.com/blog/ecommerce-ux-best-practices) supports clear navigation and product discovery; its [search guidance](https://baymard.com/blog/search-bar-ui) supports visible, identifiable search controls.

## Validation before slice completion

Use an isolated synthetic API and browser to test combined filters, sorting, URL/back navigation, pagination, comparison selection, empty/error/invalid cases, mobile dialog keyboard behavior and focus restoration. Inspect 320, 375, 390, 768, 1024, 1440 and 1920 px screenshots, reduced motion, image failure, and an admin comparison. Run lint, typecheck, build and applicable regression tests. Document unavailable performance, assistive technology or real-image checks rather than implying coverage.

## Implementation and review

Implemented locally with page-scoped CSS, locally licensed Inter, a revised title/search/filter hierarchy and square product imagery. Existing search, filter, comparison and pagination logic and API contracts were retained. The loading view shares the page styling. No shared admin primitives or global tokens were edited.

Lint and production build (including Next TypeScript) passed. A separate production-mode build against an isolated synthetic API passed browser checks at 320, 375, 390, 768, 1024, 1440 and 1920 px for horizontal overflow, result count and browser page errors. At mobile width it verified opening the filter dialog, Escape/focus return, applying a category, browser back, search and sort URL updates, and empty/error displays. The test data intentionally had no images. [Mobile](screenshots/catalog-390.png) and [desktop](screenshots/catalog-1440.png) captures were inspected. One aborted RSC request appeared during the sort transition; the expected URL was reached. The development-mode run failed to open the dialog and reported a failed HMR websocket; the production-mode interaction succeeded.

Remaining limitations: the synthetic API does not actually filter or sort its dataset, so result correctness must still be checked against the real API; pagination, comparison toggling, price validation, real images, automated accessibility, performance and a separate admin visual comparison were not checked in this pass. Do not claim full regression coverage. No deployment or commit.
