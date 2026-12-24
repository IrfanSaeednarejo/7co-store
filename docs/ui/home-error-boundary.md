# Homepage runtime-error isolation proposal

Status: implemented locally and slice approved; remaining verification is recorded below. Scope: unexpected homepage page-render errors only. The existing root layout and all admin handling stay unchanged.

## Problem and proposed change

The homepage currently resides at the root app segment, so a root error boundary would also apply to admin descendants. The installed Next.js route-group documentation states that group names do not enter the URL. Move only the existing homepage page into a dedicated route group under the same root layout, preserving `/`, its metadata and all imports; place a homepage-only error boundary in that group using the existing public recovery component. Keep the homepage CSS and image component in their existing locations if practical. Do not move or modify admin routes, shared state, data contracts or the root layout.

This protects against errors within the homepage segment, not errors thrown by the root layout. Root-layout recovery is still shared with admin and remains outside this proposal. Preserve all current expected catalog error and empty states; an error boundary is for unexpected rendering errors only. Never expose error details or submit orders from retry.

## Validation

Use a temporary synthetic failure injected only in an isolated test build, then restore the production source. Confirm homepage recovery and retry, `/` metadata and catalog links, seven representative widths, reduced motion, real HTTP 404 behavior on existing routes, and that admin routes do not render the storefront boundary. Run lint, build and relevant local regression. Do not connect to production data, perform real orders, deploy or commit. Document limits, especially root-layout failures and authenticated admin visual coverage.


## Implementation and verification

The homepage page now resides in `client/app/(home)/page.tsx` with a group-local error boundary. The public `/` URL, homepage CSS/image components, metadata, root layout and admin files remain unchanged. Expected catalog error handling is unchanged. Root-layout failures remain outside this boundary.

Lint, production build and `git diff --check` passed. The existing synthetic homepage suite passed its seven widths and state/axe checks. A temporary client probe was included only in a local test build and removed from source immediately afterwards. Its synthetic failure showed the safe error state at seven widths, exposed no test error text, and recovered through keyboard retry; homepage title and canonical URL, public 404 and admin login isolation were checked. The complete isolated end-to-end suite then passed desktop and mobile storefront, checkout, contention, staff and shipment workflows. Temporary databases and synthetic records were used; no real order was submitted. The normal build was restored.

The probe tests a client-rendered homepage error, not every possible server, root-layout or network failure. Authenticated admin screen-by-screen visual comparison, real image delivery, full screen-reader checks and field performance remain open. No deployment or commit.
