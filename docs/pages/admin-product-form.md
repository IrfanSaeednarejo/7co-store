# Admin Product Create and Edit

## Purpose and routes
Create a catalog product or edit an existing one, including Cloudinary image assets. Routes: `/admin/products/new`, `/admin/products/[id]/edit`.

## User stories
- Enter accurate watch details, PKR price, brand/category, specifications, availability, and publication state.
- Upload/reorder/describe images and see validation before saving.
- Leave without losing work accidentally.

## Data and API
Create: `POST /api/v1/admin/products`; read: `GET /api/v1/admin/products/:id`; update: `PATCH /api/v1/admin/products/:id`; image signature: `POST /api/v1/admin/uploads/signature`; categories/brands from admin list endpoints. Cloudinary direct upload only after signed parameters. ProductInput schema shared via proposed `shared/`.

## Component tree
`AdminLayout → ProductFormHeader → IdentityFields → PriceAndInventory → BrandCategoryFields → SpecificationsEditor → ImageManager → PublicationControls → Save/Cancel`.

## States
- Loading: edit loads record/options; creation loads options.
- Empty: create defaults with no images; edit not-found shows admin 404.
- Error: inline field errors, duplicate SKU/slug conflict, Cloudinary upload error with retry/remove, and save failure preserves draft.
- Success: save confirmation and route to edit/detail/list; unsaved-change guard on navigation.

## Responsive behavior
Desktop grouped form sections with image manager aside; mobile one column and native file picker. Upload progress stays visible without blocking all fields.

## Interactions and motion
Dynamic specification rows; image upload progress, reorder, alt-text edits, remove confirmation; draft/publish action. Use `fast` 120 ms field feedback, `standard` 220 ms reorder state. Reduced motion uses immediate reorder feedback and no animated progress decoration.

## Accessibility and SEO
Session required, noindex/no-store. Labels and descriptions for price (PKR), stock and uploads; announce upload progress/errors; drag reorder must have keyboard move controls; alt text required for published hero images.

## Acceptance criteria
- Server validates required fields, uniqueness, allowed image assets, and PKR price precision.
- Cloudinary secrets never reach browser; only signed params are exposed to authenticated staff.
- Product cannot publish without required content and a usable primary image.
- Unsaved work is preserved after recoverable failures.

## Test plan
Test create/edit, schema errors, duplicate SKU/slug, decimal-to-paisa conversion, category/brand selection, signed upload success/failure/limits, reorder keyboard behavior, unsaved guard, and publish validation.
