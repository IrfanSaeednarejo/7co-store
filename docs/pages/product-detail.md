# Product detail

## Purpose and route
Show accurate product information and let a shopper add the watch to cart. Route: `/products/[slug]`.

## User stories
- Review imagery, price in PKR, description, specifications, brand/category, and availability.
- Choose quantity within available limits and add the item to cart.

## Data and API
Phase 4: `available` and `quantityLimit` derive from reconciled physical minus reserved stock. Unreconciled products are unavailable. Public data never includes reserved units or inventory movements. Checkout reservation remains Phase 6.
`GET /api/v1/products/:slug`. Product returns active record, ordered Cloudinary images, `pricePaisa`, `currency`, specifications, and availability. Inventory semantics need Gate 1 confirmation.

## Component tree
`PublicLayout → Breadcrumbs → ProductGallery → ProductSummary (brand, name, price, availability) → QuantityControl → AddToCart → Specifications → RelatedProducts → SiteFooter`.

## States
- Loading: gallery and summary skeletons.
- Empty: no separate empty state; `404` for unknown/unpublished slug.
- Error: retry panel with a catalog return link.
- Success: selected image and product data; add button enabled only when orderable.

## Responsive behavior
Desktop: gallery and purchase summary side-by-side; mobile: swipeable gallery with keyboard buttons, details below, sticky add-to-cart action only when it does not cover content.

## Interactions and motion
Gallery thumbnails update the main image; zoom is an explicit control; quantity respects server-provided limits; add-to-cart opens the cart drawer and announces success. Use `fast` 120 ms control feedback, `standard` 220 ms drawer. Reduced motion uses instant image swaps and no parallax.

An optional watch viewer opens below the gallery. It shows a clearly labeled generic illustration, with keyboard rotation and reset. With reduced motion or without CSS 3D support, it offers a static front view. Product photos remain the reference for the actual watch.

## Accessibility and SEO
Gallery controls have names and selected state; meaningful images have alt text; quantity input has a label and bounds. Product JSON-LD only from verified fields. Set unique title/description, canonical slug, and social image from the product record.

## Acceptance criteria
- Unknown products return a branded 404; inactive products are not exposed publicly.
- Add-to-cart preserves the product ID, current price snapshot, and quantity.
- Availability and specs are truthful and no unverified claims appear.

## Test plan
Test data render, gallery keyboard behavior, quantity limits, add-to-cart, unavailable product, API failure, SEO metadata, and mobile sticky action.
