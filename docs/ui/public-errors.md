# Public runtime-error proposal

Status: proposed for slice review. Scope: unexpected runtime errors within existing catalog, product, cart, checkout, confirmation, tracking, comparison and public catch-all route segments. Preserve admin routes and the existing specific API-error and not-found states.

## Purpose and behavior

Present a safe, readable recovery state if an unexpected rendering error reaches a public route boundary. Show a concise message, a framework-provided retry action and a catalog link. Do not show error objects, stack traces, private references, contact information or invented support details. Use the approved storefront palette, typography, 44px actions and visible focus; no essential animation. Retrying must not submit an order or change cart or inventory state.

## Isolation and known boundary

Use segment-level error boundaries and a shared storefront-only presentation. Do not add a root or global boundary: these could change admin handling, which is explicitly out of scope. The homepage currently lives at the root segment; it would not be covered by these segment boundaries. Covering unexpected homepage/root-layout failures without impacting admin requires separate architecture review and is outside this slice. Existing expected API-failure messages, HTTP 404s, metadata, authorization and checkout safeguards remain unchanged.

## Verification

Test recovery presentation and retry with an isolated test-only injected failure; check catalog, product, cart, checkout, confirmation, tracking, comparison and catch-all boundary placement. Verify no private error details, keyboard action, mobile/desktop fit, reduced motion, unaffected admin routes, lint and build. Do not simulate or submit real orders. Document any boundaries that cannot be safely exercised and any missing accessibility/performance/admin visual checks. No deployment or commit.


## Implementation and review

Implemented segment-level public error boundaries for catalog, products, cart, checkout, order confirmation, tracking, comparison and the public catch-all, sharing a storefront-only recovery component. No root/global or admin error boundary was added. Lint and production build passed. A production-mode browser test injected a malformed synthetic comparison response, verified the safe message without the injected value, checked seven widths, keyboard retry and successful recovery, and confirmed admin login did not display the public error. The mobile capture was inspected.

The injected runtime failure exercised only the comparison boundary; the other segment boundaries were compiled but not independently triggered. Homepage/root-layout errors remain outside this slice. Full keyboard and assistive-technology testing, automated accessibility, performance and a before/after admin visual comparison remain open. No orders, deployment or commit.


## Homepage follow-up

A separate approved homepage route-group boundary was added and verified with a temporary synthetic client failure. Root-layout errors remain outside these public-only boundaries. See `home-error-boundary.md`.
