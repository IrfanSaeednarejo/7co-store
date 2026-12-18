# Admin Categories

## Purpose and route
Manage the category taxonomy used to organize public catalog products. Route: `/admin/categories`.

## User stories
- List, create, edit, order, and archive a category.
- Understand when a category is still referenced by products.

## Data and API
`GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PATCH /api/v1/admin/categories/:id`, `DELETE /api/v1/admin/categories/:id` (archive semantics proposed). Fields: name, unique slug, optional description, status, sort order.

## Component tree
`AdminLayout → PageHeader/CreateCategory → CategoryTable → CategoryFormDialog → ArchiveConfirmation`.

## States
- Loading: list skeleton.
- Empty: first-category prompt.
- Error: validation/slug conflict, referenced-category conflict, or retryable API failure.
- Success: list with active/archive status and product reference count if API supports it.

## Responsive behavior
Desktop table; mobile card list and full-width edit dialog.

## Interactions and motion
Create/edit dialog with slug suggestion, explicit save; reorder only if approved. Archive warns when referenced. Use `standard` 220 ms dialog; reduced motion removes travel.

## Accessibility and SEO
Admin-only, noindex; labelled form/dialog and list; keyboard control for ordering; announce save/error status and preserve focus after close.

## Acceptance criteria
- Slugs stay unique and server-valid.
- Referenced categories cannot be hard-deleted; archive behavior follows the approved policy.
- Category changes do not silently orphan products.

## Test plan
Test list/empty/create/edit/duplicate slug/archive/reference conflict, authorization, dialog keyboard loop, and mobile layout.
