# Homepage runtime-error isolation proposal

Status: proposed for slice review. Scope: unexpected homepage page-render errors only. The existing root layout and all admin handling stay unchanged.

## Problem and proposed change

The homepage currently resides at the root app segment, so a root error boundary would also apply to admin descendants. The installed Next.js route-group documentation states that group names do not enter the URL. Move only the existing homepage page into a dedicated route group under the same root layout, preserving `/`, its metadata and all imports; place a homepage-only error boundary in that group using the existing public recovery component. Keep the homepage CSS and image component in their existing locations if practical. Do not move or modify admin routes, shared state, data contracts or the root layout.

This protects against errors within the homepage segment, not errors thrown by the root layout. Root-layout recovery is still shared with admin and remains outside this proposal. Preserve all current expected catalog error and empty states; an error boundary is for unexpected rendering errors only. Never expose error details or submit orders from retry.

## Validation

Use a temporary synthetic failure injected only in an isolated test build, then restore the production source. Confirm homepage recovery and retry, `/` metadata and catalog links, seven representative widths, reduced motion, real HTTP 404 behavior on existing routes, and that admin routes do not render the storefront boundary. Run lint, build and relevant local regression. Do not connect to production data, perform real orders, deploy or commit. Document limits, especially root-layout failures and authenticated admin visual coverage.
