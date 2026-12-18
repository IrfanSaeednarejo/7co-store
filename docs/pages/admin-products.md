# Admin Products List

## Purpose and route
Let staff find and manage products in the catalog. Route: `/admin/products`.

## User stories
- Search/filter by name, SKU, brand, category, and publication status.
- Create a product, edit it, or archive it with clear consequences.

## Data and API
`GET /api/v1/admin/products?q=&status=&category=&brand=&page=&pageSize=&sort=`; archive via `DELETE /api/v1/admin/products/:id` (soft-archive proposal). Requires admin session.

## Component tree
`AdminLayout → PageHeader/CreateProductLink → ProductSearchFilters → ProductsTable/ProductCards → Pagination → ArchiveConfirmation`.

## States
- Loading: table/card skeletons.
- Empty: no products yet with create CTA; no-match state has clear-filters.
- Error: preserve filters and offer retry.
- Success: image, name, SKU, PKR price, status, updated date, and edit/archive actions.

## Responsive behavior
Desktop data table; mobile labelled product cards with actions in an accessible menu. No horizontal page scrolling.

## Interactions and motion
Filters are URL-backed; archive requires confirmation and explains public visibility change. Use `fast` 120 ms controls and `standard` 220 ms confirmation. Reduced motion removes modal travel.

## Accessibility and SEO
Admin session required, noindex/no-store; table semantics, image alt, labelled sort controls, keyboard menu, and text status. Confirm archive action is keyboard accessible.

## Acceptance criteria
- Staff can locate and edit a product or begin creation.
- Archived products are omitted from public catalog; behavior is confirmed at Gate 1.
- Prices display in PKR and status is not color-only.

## Test plan
Test search/filter/page, empty/no matches, archive/cancel, auth, mobile card actions, keyboard operation, and correct PKR/image display.
