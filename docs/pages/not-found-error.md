# Not Found and Error

## Purpose and routes
Provide useful recovery for missing routes/resources and unexpected client failures. Routes: global `not-found.tsx`, `error.tsx`, and admin-specific not-found/error boundaries as needed.

## User stories
- A shopper can return to catalog/home when a URL or product is missing.
- A staff user sees a safe error and can retry without losing the admin context.

## Data and API
No data requirement. Resource not-found can result from `GET /products/:slug`, admin detail routes, or confirmation reference lookup. Do not expose server error details.

## Component tree
`PublicLayout/AdminLayout → ErrorHeading → ShortExplanation → Retry (where safe) → ReturnLink`.

## States
- Loading: handled by route-level loading boundary, not an indefinite error screen.
- Empty: 404 page is the expected missing-resource view.
- Error: friendly error code/request ID if supplied; show retry when idempotent.
- Success: route recovers and renders target content.

## Responsive behavior
Centered, narrow text block with visible return action at all viewport sizes; avoid fixed heights that clip on mobile.

## Interactions and motion
Retry and navigation are direct. Use `fast` 120 ms focus/hover feedback; reduced motion uses no entrance animation.

## Accessibility and SEO
Use `role="alert"` only for urgent errors; heading and status text should be announced in a logical order. 404 responses return real 404 status and `noindex`; error pages never expose stack traces.

## Acceptance criteria
- Public and admin failures have context-appropriate recovery.
- Network failures do not masquerade as 404; admin errors retain authentication protections.

## Test plan
Test unknown route/product/order, client boundary retry, API outage, status codes, keyboard return action, responsive layout, and absence of stack traces.
