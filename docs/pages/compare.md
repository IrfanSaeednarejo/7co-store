# Watch comparison


## Status: retired (2026-12-24)

The owner removed watch comparison, its dedicated route and API, and requested cleanup of its local browser data. The earlier specification below is retained as historical context and is no longer an active feature contract.

## Purpose and route
Let anonymous shoppers compare up to three published watches at `/compare`.

## User stories
Select watches from cards or details, inspect current differences, remove one or clear all, and return to details.

## Data and API calls
Only slugs are stored in browser local storage. `POST /api/compare` reads up to three current public product details from `GET /api/v1/products/:slug`. Prices and availability are refreshed; no customer profile is created.

## Component tree
`PublicLayout → ComparisonView → SelectionControls / ComparisonTable → ProductLinks`.

## Loading, empty, error, and success states
Loading announces a current-data fetch. Empty explains how to select watches. API error offers retry. Missing or archived watches show an unavailable column that can be removed. Success lists actual brand, price, availability, and existing specifications; absent values say “Not specified.”

## Responsive behavior
The labeled comparison region scrolls horizontally on narrow viewports without widening the page. Controls retain a 44 px touch height.

## Interactions and motion tokens including reduced-motion fallback
Toggle, remove and clear are immediate. No nonessential animation is introduced; reduced-motion behavior is identical.

## Accessibility
Native buttons expose pressed state on cards, a status message announces changes, the comparison uses table headers and row labels, and keyboard users can focus the scroll region.

## SEO/metadata
The personal selection route is noindex. Public catalog data is fetched without caching.

## Acceptance criteria
At most three unique slugs persist across navigation; archived or missing products are handled; no invented specifications or private data appear.

## Test plan
Browser test add/remove/clear, limit, mobile scroll, keyboard, reduced motion and missing products. Verify current price and availability after a catalog change.