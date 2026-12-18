# Admin Brands

## Purpose and route
Manage watch brands displayed in product details and catalog filters. Route: `/admin/brands`.

## User stories
- List, create, edit, and archive a brand.
- See when a brand is still used by catalog products.

## Data and API
`GET /api/v1/admin/brands`, `POST /api/v1/admin/brands`, `PATCH /api/v1/admin/brands/:id`, `DELETE /api/v1/admin/brands/:id` (archive semantics proposed). Fields: name, unique slug, optional description/display metadata, status, sort order.

## Component tree
`AdminLayout → PageHeader/CreateBrand → BrandTable → BrandFormDialog → ArchiveConfirmation`.

## States
- Loading: list skeleton.
- Empty: first-brand prompt.
- Error: validation/slug conflict, referenced-brand conflict, or retryable API failure.
- Success: list with active/archive status and product reference count if API supports it.

## Responsive behavior
Desktop table; mobile card list and full-width edit dialog.

## Interactions and motion
Create/edit dialog with slug suggestion and explicit save. Archive warns when referenced. Use `standard` 220 ms dialog; reduced motion removes travel.

## Accessibility and SEO
Admin-only, noindex; labelled form/dialog and list; announce save/error status and preserve focus after close.

## Acceptance criteria
- Slugs stay unique and server-valid.
- Referenced brands cannot be hard-deleted; archive behavior follows the approved policy.
- Brand changes do not silently orphan products.

## Test plan
Test list/empty/create/edit/duplicate slug/archive/reference conflict, authorization, dialog keyboard loop, and mobile layout.
