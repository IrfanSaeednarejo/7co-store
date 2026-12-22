# Catalog

Phase 8: Search checks exact SKU and name, indexed product text including existing specification values, and active brand/category name prefixes. Punctuation is normalized; a query containing no searchable characters returns no results. Cards expose comparison selection. URL-backed filters, sorting and pagination remain intact. Text-index replacement requires a reviewed Phase 9 migration before production rollout.

## Purpose and route
Let shoppers search, filter, sort, and page through active watches. Route: `/catalog`; query parameters encode shareable state.

## User stories
- Search by product name or description.
- Narrow by category, brand, and PKR price range; sort results and move between pages.
- Understand the active filters and clear them.

## Data and API
`GET /api/v1/products?q=&category=&brand=&minPricePaisa=&maxPricePaisa=&sort=&page=&pageSize=`; `GET /api/v1/categories`; `GET /api/v1/brands`. Response includes product cards and pagination metadata. Reject invalid ranges and unknown sort values server-side.

## Component tree
`PublicLayout → SiteHeader → Breadcrumbs → CatalogHeading → SearchField → FilterPanel (Category, Brand, Price) → SortSelect → ResultCount/ActiveFilters → ProductGrid → Pagination → SiteFooter`.

## States
- Loading: keep controls mounted and render card skeletons with announced busy state.
- Empty: explain no matches and offer clear-filters/search-edit actions.
- Error: preserve URL filter state and show retry.
- Success: render results, count, applied chips, and pagination.

## Responsive behavior
Desktop: persistent sidebar or filter rail and grid. Mobile: filter sheet/dialog with focus management, search and sort visible above grid, pagination as large controls.

## Interactions and motion
Search submits after Enter or a debounced pause; filters update URL and results; sort/page changes preserve other parameters. Use `fast` 120 ms for chips and `standard` 220 ms for filter sheet. Reduced motion removes sheet travel and uses immediate visibility/opacity.

## Accessibility and SEO
Label all filters; use native form controls where practical; announce result-count changes; trap/restore focus in filter dialog. Metadata reflects selected category when appropriate; canonicalize search/filter URLs to avoid duplicate indexation; products link to detail pages.

## Acceptance criteria
- Search/filter/sort/page state is shareable and browser back restores state.
- Product cards have clear image alt, name, and PKR price.
- Empty and error states offer useful recovery and all controls work by keyboard.

## Test plan
Test combined filters, invalid query parameters, pagination boundaries, browser back, no results, API failure, mobile filter dialog, keyboard flow, and metadata.
