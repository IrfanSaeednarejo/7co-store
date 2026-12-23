# Public not-found redesign proposal

Status: proposed for slice review. Scope: unknown public paths and invalid or unknown tracking references. Existing product and receipt not-found pages were redesigned with their respective slices. Keep all admin error and not-found behavior unchanged.

## Purpose and composition

Give shoppers a clear recovery route when a public page or tracking reference does not exist. Use the established storefront black/dark palette and Inter with a simple heading, factual explanation and a prominent link to browse watches; tracking failures additionally link back to the reference form. On mobile, actions remain at least 44px and text wraps without overflow. Do not expose reference values, internal errors, stack traces, customer data or fake support channels.

## Routing and protection

The application currently has product- and receipt-specific not-found pages, but unknown paths and tracking references use the framework fallback. An unknown-admin route also invokes `notFound()`, so changing the root not-found boundary could alter admin. Propose a public catch-all route with a local not-found boundary and a separate tracking-reference boundary, preserving HTTP 404 and noindex. Verify that Next.js route precedence preserves admin routes and authentication, product and receipt 404s, and all established URLs. Do not change admin code or global error boundaries. Unexpected-error boundaries are deferred to a separately reviewed slice because a root boundary could affect admin.

## Verification

Use isolated synthetic responses to check unknown public URL, invalid/unknown tracking reference, product and receipt 404 HTTP status, noindex, safe recovery links, keyboard focus, responsive views at 320, 375, 390, 768, 1024, 1440 and 1920px, and reduced motion. Check unknown admin routing and admin login before/after; do not access private data. Run lint and build. Record any limitations. No deployment or commit.


## Implementation and review

Implemented a public catch-all with its own not-found boundary and a tracking-reference not-found boundary. Product, receipt, admin and global error boundaries were not changed. Lint and production build passed. Browser tests at all seven requested widths verified HTTP 404, noindex, no page-level overflow, recovery destinations and no page errors for an unknown public path; invalid tracking reference, invalid product slug and invalid receipt reference also returned 404 with their intended pages. An unauthenticated unknown admin path did not display the public fallback or storefront footer, and the comparison route remained reachable. Mobile screenshots of both new states were inspected.

A valid-looking but unknown tracking reference with an isolated API, an authenticated unknown-admin route, full keyboard interaction, automated accessibility, performance and an admin before/after visual comparison remain untested. Unexpected runtime error boundaries remain a separate slice. No deployment or commit.
