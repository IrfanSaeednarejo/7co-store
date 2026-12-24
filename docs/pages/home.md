# Home

## Purpose and route
Introduce Sevenco Store and direct shoppers to watch discovery. Route: `/`.

## User stories
- As a shopper, I can understand this is a watch store and get to the catalog quickly.
- I can browse selected watches and categories without relying on unverified claims.

## Data and API
Read active categories and a small curated set of active products with price in PKR, image, name, and slug. Calls: `GET /api/v1/categories`, `GET /api/v1/products?sort=featured&pageSize=6`. Curated order/featured flag is a planning proposal to confirm.

## Component tree
`PublicLayout → SiteHeader → HomePage → Hero (headline, catalog CTA, watch image) → FeaturedProducts → CategoryLinks → EditorialFeature → SiteFooter`. Use approved Cloudinary image assets; do not invent watch specifications or brand claims.

## States
- Loading: stable hero shell and product-card placeholders.
- Empty: hero with catalog CTA; omit empty product/category sections with a restrained message.
- Error: keep navigation and hero usable; show retryable inline section error.
- Success: render active categories and selected products.

## Responsive behavior
Large screens use a split editorial hero and multi-column product grid. On phones, stack the hero, keep its CTA in the first viewport, and use a two-column product grid where card content remains readable.

## Interactions and motion
Primary CTA opens `/catalog`; category and product cards navigate to their destinations. Use `standard` 220 ms for hover/focus feedback and `expressive` 420 ms for one restrained hero reveal. Reduced motion removes reveal/scroll choreography and leaves content immediately visible.

## Accessibility and SEO
One H1; landmarks; descriptive alt text; keyboard-visible focus; AA contrast; no autoplay audio/video. Set title `Sevenco Store | Watches`, a factual meta description, canonical `/`, and social metadata only from approved assets.

## Acceptance criteria
- Shopper can reach catalog, category, and product detail.
- Only published catalog data is displayed; all prices say PKR.
- Layout works at 360 px through desktop widths and reduced-motion mode.

## Test plan
Check hero CTA, category/product navigation, loading/error/empty data, keyboard focus order, mobile layout, metadata, and reduced motion.

## Hero redesign slice (review)
The approved hero uses the supplied Sevenco video in a full-width layout with lower-centered copy. Playback is muted, inline and looping, with a pause control; reduced motion and video failure display a poster extracted from the supplied footage. Catalog-derived selected-watch facts and links remain available independently of the video. The hero reserves its height across loading and error states. The existing sections below remain in their current order for later slice reviews.

## Selected-watches redesign slice (review)
The existing selected catalog products appear in a horizontal row with previous/next buttons and a keyboard-focusable scrolling region. The product name, PKR price, availability, image or missing-image state, and product destination remain data-driven. The existing loading, single-product, empty and error messages remain. At narrow widths the row scrolls horizontally; reduced-motion mode disables smooth scrolling. Category links remain a separate section.

## Category section redesign slice (review)
Category names remain data-driven links to the existing filtered catalog. A centered introduction precedes responsive text-led choices with visible dividers. Incomplete rows expand their remaining links. The section is omitted when there are no categories; a retryable error remains when the request fails. No category imagery is assumed. Focus is visible and reduced-motion mode removes arrow travel.

## Selected-watches reference refresh (review)
The existing selected-watches row is restyled with larger portrait media areas, product actions inside existing links, and responsive carousel navigation. Product name, PKR price and availability remain visible. Landscape images are contained so watches are not cut off; portrait images fill the frame. The heading remains Selected watches because no bestseller ranking is available.

## Story section redesign slice (approved)
The home editorial section presents the owner-supplied photo with approved Sevenco copy and the existing catalog link. Its image uses responsive lazy loading with a reserved frame; mobile places the image before the copy. The image description does not identify the people or claim a company history. If the image fails, its alternative text and the catalog link remain available.

## Fictional sample-review prototype (approved)
After the story, a static, prominently labeled fictional sample demonstrates the review layout with supplied watch photographs and invented names and copy. It contains no ratings or customer claims and does not fetch or submit review data. A horizontal row has previous and next controls; cards reveal their sample on hover or activation by keyboard or touch. The name and fictional label remain visible. Reduced motion removes the width transition and smooth scrolling. Images are decorative, lazy loaded, and contained in reserved frames; their failure does not prevent reading the sample. Check arrow controls, card activation, focus, narrow viewports, labeling, contrast, missing images, and reduced motion. Genuine reviews and submissions remain deferred.
