# Progress

## Phase 7 shipment management — locally verified, Gate 7 review
- Starting branch `main` pointed to `3ac9c6ce053f867c76d7bdc53bc7eae51794bc51`, which already contains the Phase 6 commits. The prior handoff revision `64800423` was stale. Existing changes were preserved; no reset or commit was made.
- Added one-shipment-per-order model, guarded preparation and lifecycle transitions, transactional dispatch consumption, transactional inspected returns, staff shipment queue/detail/actions, customer-safe private tracking, order links and dashboard indicators. Cancellation now closes preparation and conflicts with dispatch. D-014 records the approved rules.
- Baseline `npm run typecheck` passed before editing. Verified locally on 2026-12-22: `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:shipment`, `npm run test:inventory`, `npm run test:delivery`, `npm run test:reservation`, `node scripts/local-e2e.mjs` and `git diff --check` passed. The integration suites used synthetic data and a temporary local MongoDB replica set. The browser run passed at 1440 px and 390 px, including managed preparation, dispatch, private tracking by keyboard submission, and delivery with reduced motion at mobile width. Git emitted line-ending conversion warnings but no diff-check errors.
- No deployment, production data change, or real-shopper enablement. Historical order commitments and reserved-balance discrepancies remain production blockers.

## Phase 6 transactional reservation — implemented locally, not deployed
- Added per-order, per-product reservation records. A checkout transaction validates the acknowledged delivery fee, destination, current product price and available stock, then conditionally updates Product balances, writes reservation and movement records, and inserts the immutable order. The policy write fence serializes checkout pricing validation with staff fee updates. Accepted idempotency keys are recovered before current stock or pricing checks.
- Staff can see allocations and movement IDs from order and inventory details. Review and confirmation retain stock. Cancellation requires a reason and releases all active allocations in one transaction; legacy cancellation leaves inventory unchanged. Newly reserved orders cannot use the old fulfilled transition. Public availability derives from the updated Product balance.
- Isolated replica-set integration tests cover contention, multi-item atomicity, duplicate and conflicting keys, uncertain retry, pricing changes, rollback, cancellation, staff races, archive conflicts and legacy records. The local browser suite covers desktop/mobile checkout, active reservations, confirmation, cancellation, last-unit contention and existing catalog/admin regression.
- Verified locally on 2026-12-22: `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:inventory`, `npm run test:delivery`, `npm run test:reservation`, `node scripts/local-e2e.mjs` and `git diff --check` passed. The test suites used synthetic data and a local MongoDB replica set; browser checks used local Chrome. No production integration was verified.
- No production data, deployment or Phase 6 commit. Before rollout, staff must reconcile open historical commitments and any nonzero aggregate reserved balance lacking matching active records. Phase 7 must implement dispatch consumption, shipment and returns.

## Phase 5 delivery pricing — implemented locally, not deployed
- D-012 records the approved PKR 250 default, Pakistan-only delivery, tax-inclusive product pricing and immutable order pricing. The policy requires protected staff initialization; application startup does not create or overwrite it.
- Added a singleton delivery policy, append-only change records, revision checks, mutation retry handling, public quote API and protected settings page. Cart and checkout show one order-level delivery fee and totals. New orders save subtotal, fee, total, policy revision and tax treatment; historical receipts show unrecorded delivery as unknown.
- The order route finds accepted idempotency attempts before current policy, product and availability checks. An uncertain checkout attempt retains its original key and acknowledged fee/revision without storing contact or address in browser storage. A definitive stale-fee conflict returns the current quote and requires explicit acknowledgement.
- Local shared/server/client build, lint, typecheck, delivery integration, Phase 4 inventory integration, and desktop/mobile browser regression passed on 2026-12-22 against a synthetic single-node MongoDB replica set. The browser suite verified delivery settings, a stale-fee rejection, explicit acknowledgement, accepted receipt/admin totals, lost-response retry and existing product archive/session flows. No production records, deployment, migration or Phase 5 commit were performed. Checkout still does not reserve stock. Phase 6 must integrate reservation with pricing and order persistence before shopper rollout.

## Phase 4 inventory foundation — implemented locally, not deployed
- Approved inventory policy is recorded in D-011. Product holds physical/reserved balances and an inventory revision. Available stock is derived; legacy quantity is a read-only opening candidate. Staff confirm opening stock and make audited adjustments through a new protected inventory API and `/admin/inventory` screens. Ordinary catalog edits cannot write stock.
- Public catalog and checkout check reconciled available stock, but checkout still does **not** reserve it. The expanded workflow is not ready for real shoppers until Phase 6 reservations are implemented and verified.
- Local verification: baseline `npm run lint` and `npm run typecheck` passed; post-change `npm run typecheck` and `npm run build` passed; `npm run test:inventory` passed against an isolated replica set; `node scripts/local-e2e.mjs` passed at 1440 px and 390 px after its Next client was built against the temporary API. Cloudinary remained mocked. A first browser run failed at login because a previous build had embedded another API URL; the runner now builds for its isolated API.
- No migration, production reconciliation, deployment, or commit was performed. Phase 5 delivery pricing, Phase 6 reservations/cancellation, and Phase 7 dispatch/tracking/returns remain dependent work.

## Done
- Phase 0: installed Impeccable project-scoped, captured the supplied brief in `PRODUCT.md`, and installed `@playwright/test` in `client/`.
- Added Impeccable runtime-only ignore patterns to the root `.gitignore`; shared design artifacts remain trackable.
- Confirmed Node.js v26.15.1 and npm 11.21.3 are installed at `C:\Program Files\nodejs`; this shell's PATH does not include that directory, so use the full executable path until the shell refreshes.
- Checked the plugin catalog for a theme/token skill; no dedicated match was found, and no overlapping design skill was installed.
- Phase 0: created operating/permission/decision/product/design docs and initial architecture, data, API, pages, testing, and progress docs.
- Recorded confirmed user decisions: Sevenco Store, PKR, and Cloudinary.
- Phase 1: wrote the page inventory and 15 per-page specifications, data model, REST API contract, architecture, test strategy, open questions, and implementation task order.
- Confirmed user decisions: customer-facing brand is Sevenco Store, prices are in PKR, and product image storage is Cloudinary.
- Ran the requested Impeccable doctor pass. It reports one mention finding (design coverage headings) and one route finding (`design-compact` proposal); no auto fixes were reported.

## Phase 2 complete — Gate 2 review
- Gate 1 approved by the user; Phase 2 foundation scaffolding is complete.
- Added npm workspaces for `client`, `server`, and `shared`, with a root lockfile.
- Added strict TypeScript configs, shared Zod health/error schemas, ESLint flat config, and Prettier config.
- Added a minimal Next App Router shell and Tailwind tokens mapped from `DESIGN.md`.
- Added the Express API skeleton with environment validation, structured logging, request IDs, Helmet, CORS, JSON size limit, rate limiting, a health/readiness route, and a consistent error handler.
- Confirmed the user's Impeccable hook approval via `/hooks`.
- Verification: `npm run lint`, `npm run typecheck`, and `npm run build` pass on Node.js v26.15.1 / npm 11.21.3.
- Runtime HTTP smoke check passed: liveness returns 200, readiness returns the expected 503 without MongoDB configured, and an unknown API path returns the standard 404 error envelope.
- No secrets are included; server environment examples use safe placeholders.

## Pending
- User confirmed the Impeccable project hook approval via `/hooks`.
- No saved Impeccable build-path preference. This session defaults to comp-first for landing/showcase surfaces and code-first for app screens; no setting was saved.

## Open questions before the affected vertical slices
- Order status transitions, stock behavior, shipping/tax, checkout address fields, and data retention.
- Admin bootstrap/session policy and Cloudinary upload limits.
- Confirm home curation, product search scope, brand assets/copy, PKR display convention, and appetite for a later 3D/scroll showpiece.

## Ordered implementation tasks

### T01 — Foundation (complete)
- Scope: npm workspace, strict TypeScript, lint/format, env validation, Tailwind tokens, Next base layout, Express skeleton/security/error handling/health route.
- Files: root `package.json`; `client/**`; `server/**`; `shared/**`; `.env.example` files; tooling configs.
- Done when: client/server build, lint, and strict typecheck pass; health route and error envelope work; no secrets are committed.

### T02 — Design primitives (ready for review)
- Gate 2 approved. Added reusable buttons, a labeled text field, PKR prices, availability, status panels, disclosures, native dialogs and drawers, a product card and a responsive container.
- Review the examples at `/design-review`. The product uses sample data and a photography placeholder. Prices use locale formatting from integer paisa pending a final display convention.
- Lint, strict typecheck and production build passed. Chrome checks at 390 px and 1440 px covered horizontal overflow, keyboard opening and dismissal, focus containment and return, disclosures and field descriptions. Reviewed both viewport captures.
- The user approved this slice and authorized the catalog.
- Scope: shared buttons, fields, prices, dialogs, cards, responsive shells, focus and reduced-motion patterns.
- Files: `client/app/**`, `client/components/**`, Tailwind/design tokens, tests.
- Done when: primitives meet `DESIGN.md`, keyboard and mobile checks pass, and no page-specific business behavior is embedded in primitives.

### T03 — Catalog API and Catalog page (ready for review)
- Added public product, category and brand reads backed by MongoDB and shared Zod contracts. The catalog exposes active products, PKR prices, availability and optional Cloudinary images.
- Added the `/catalog` route with URL-backed search, filters, sorting and pagination. The page reuses the product card, fields, buttons, drawer and feedback panels.
- Lint, strict typecheck and production build passed. An isolated MongoDB check with synthetic data covered combined filters, text search, sorting, invalid queries, pagination boundaries, active-only results and database unavailability. Chrome checks at 390 px and 1440 px covered browser back, filter navigation, empty and error states, and focus return on the mobile filter drawer. Reviewed both viewport captures.
- Captures use synthetic records with image fallbacks. Actual Cloudinary photography, the product detail destination and the full storefront footer are future work.
- Local review uses `MONGODB_URI` for a development database with active catalog records, the API dev server, and the client dev server. Build the shared workspace before starting both servers.
- Scope: product/category/brand read API; catalog query schemas, search, filters, sorting, pagination, cards, empty/error states.
- Files: `shared/**`, `server/src/**`, `client/app/catalog/**`, `client/components/catalog/**`, tests, catalog spec.
- Done when: URL-backed filters round-trip; API pagination and validation pass; desktop/mobile screenshots and accessibility review meet the spec.

### T04 — Product Detail (ready for review)
- The user approved the catalog and authorized product detail. Added the active-only detail API and the watch page with ordered gallery images, keyboard controls, touch navigation, an enlargement dialog, price and availability, specifications, related watches and product metadata.
- The add action validates quantity against the displayed inventory limit and saves a local price snapshot and quantity. Cart page, cart drawer and inventory reservation are separate later slices. The detail page keeps the action in normal document flow on mobile.
- Verified lint, strict typecheck, production build, API behavior on isolated MongoDB, and Chrome behavior at 390 px and 1440 px with synthetic products and intercepted image responses.
- Browser checks confirmed real HTTP 404 responses for missing detail pages, keyboard and touch gallery controls, focus return on close, and quantity validation across repeated add attempts.
- Scope: product detail API/UI, image gallery, specifications, availability, add-to-cart entry point.
- Files: `server/src/**`, `client/app/products/**`, product components, tests, product detail spec.
- Done when: active products render accurately, unavailable/unknown states are safe, metadata and keyboard gallery work.

### T05 — Cart (ready for review)
- The user approved product detail and authorized the cart. Added a responsive page and shared drawer, opened from the header or after adding a watch.
- The cart reads the existing device-local line format, supports quantity updates and removal, and rechecks active products through the existing product detail API. Price changes require acknowledgment. Unavailable, unverified and over-limit lines are excluded from the displayed subtotal.
- PKR totals use integer paisa throughout and retain nonzero fractional amounts. The cart page is marked noindex.
- Lint, strict typecheck and production build passed. Isolated MongoDB and Chrome checks at 390 px and 1440 px covered add, quantity changes, cross-tab updates, reload persistence, fractional PKR subtotals, price acknowledgment, stock changes, verification failures, removal, corrupt storage recovery, and drawer keyboard focus. Reviewed desktop and mobile captures using synthetic product data.
- The user approved the cart. Checkout navigation was added in T06.
- Scope: local cart state, drawer and `/cart`, quantity/remove, stale-price and availability review.
- Files: `client/components/cart/**`, `client/app/cart/**`, cart state/utilities, tests, cart spec.
- Done when: persistence and totals behave; stale data is surfaced; drawer focus management and mobile flow pass.

### T06 — Checkout and order API (ready for review)
- Added anonymous checkout, validated order creation and a private-reference confirmation page. No online payment fields or endpoints are included.
- The server checks active products, exact prices and available quantities, computes integer-paisa merchandise totals, and stores an immutable order snapshot for staff. The receipt omits name, email, phone, delivery address, notes and internal IDs.
- Retries with the same key and payload return the original reference, including after a lost response. The browser retains the attempt key and cart identifiers for retry without storing contact or address fields.
- Lint, strict typecheck and production build passed. Isolated MongoDB checks verified concurrent identical submissions, retry after product changes, price and inventory conflicts, immutable receipts, and omission of customer data. Chrome checks at 390 px and 1440 px verified cart entry, inline validation and focus, preserved form data after an error, recovery after a dropped response, and copyable confirmation. Captures use synthetic data.
- Review defaults: full name, email, phone, street address, city and country are required. Other address fields and note are optional. Country is entered by the shopper. Staff confirm availability, shipping and taxes. Submitting a request does not reserve stock. Retention and the staff status workflow remain open.
- Scope: validated no-payment order request, server price recalculation, immutable order snapshot, confirmation route.
- Files: `shared/**`, `server/src/**`, `client/app/checkout/**`, `client/app/order-confirmation/**`, tests, checkout/confirmation specs.
- Done when: one safe request is created, no payment fields exist, PII is protected, and duplicate/unavailable submissions are handled.

### T07 — Admin authentication (ready for review)
- The user approved checkout and authorized staff sign-in. Added `/admin/login`, a protected workspace, the session and logout API, and server access checks for future admin routes.
- The interactive provisioning command in [ADMIN_SETUP.md](ADMIN_SETUP.md) hashes passwords with scrypt and creates accounts without overwriting existing email addresses.
- Staff sessions use opaque cookie tokens, server-side expiry and revocation, a 30-minute default idle limit, and an eight-hour default absolute limit. Protected writes require the configured origin and a session-bound CSRF token. Login attempts are throttled.
- Browser review uses synthetic staff data. Production proxy IP handling and perimeter throttling depend on the deployment topology.
- Lint, strict typecheck and production build passed. Isolated MongoDB and Chrome checks at 390 px and 1440 px verified sign-in, safe return paths, token rotation, logout across tabs, idle and absolute expiry, disabled accounts, origin and CSRF checks, throttling and production cookie flags. The interactive provisioning command created a synthetic account with password echo suppressed.
- Admin orders and dashboard metrics await review of this slice.
- Scope: admin session/bootstrap, protected layout/routes, login/logout, CSRF/rate limits.
- Files: `server/src/auth/**`, `server/src/models/AdminUser*`, `client/app/admin/login/**`, middleware and tests.
- Done when: protected routes reject unauthenticated access; session/logout/expiry and throttling behave as approved.

### T08 — Admin Orders (ready for review)
- The user approved staff authentication and authorized admin order processing. Added the queue, workload counts, protected order details, status updates and internal notes.
- Order filters use reference prefixes, status, PKT calendar dates, sorting and pagination. Contact and delivery details and staff activity are available on authorized detail views.
- D-008 is implemented for review. Status updates compare the expected current state and save the audit entry in the same database update. Notes and status changes can be replayed with the same mutation ID after a lost response.
- Lint, strict typecheck and production build passed. Isolated MongoDB checks covered authorization, CSRF, calendar boundaries, pagination, competing status changes, repeated mutations, and public receipt privacy. Chrome at 390 px and 1440 px verified reference search, filters, keyboard focus, notes, status changes and missing-order handling. Review captures use synthetic records.
- Catalog management awaits review of this slice.
- Scope: dashboard, order list/detail, filters, audit trail, approved status workflow and staff notes.
- Files: admin API/controllers/models, `client/app/admin/**`, tests, admin order specs.
- Done when: staff can safely find and process requests; invalid transitions conflict; PII stays admin-only.

### T09 — Admin Products, Categories, and Brands (ready for review)
- The user approved admin orders and authorized catalog management. Added protected product, category and brand screens with search, filtering, pagination, create/edit, and soft archive.
- Implemented review defaults for publishing, media limits and archive conflicts. Product publishing and taxonomy edits coordinate through MongoDB transactions. Catalog writes require a replica set. See [ADMIN_CATALOG.md](ADMIN_CATALOG.md).
- Staff can upload signed JPEG, PNG and WebP images, verify them through Cloudinary, reorder them, edit alt text and detach them. No live Cloudinary writes were made during verification.
- Lint, strict TypeScript and production build passed. An isolated MongoDB replica set and mocked Cloudinary API verified authentication, signed field restrictions, image limits and metadata, stale revisions, conflicting taxonomy changes, and public publication and archive. Chrome at 390 px and 1440 px covered the product form, unsaved-change prompt, image reorder, and category and brand editing. Review screenshots use synthetic products and placeholder images.
- The user approved admin catalog management and authorized the homepage.
- Scope: catalog CRUD/archive, validation, Cloudinary signed uploads, category/brand management.
- Files: catalog admin API/models, `client/app/admin/products/**`, categories/brands pages, upload components, tests.
- Done when: product changes publish correctly; uploads are constrained and secrets stay server-side; reference/archive rules are enforced.

### T10 — Home and polish (ready for review)
- Added the storefront hero, up to six selected watches using existing featured ordering, active category links, editorial guidance and public footer.
- The hero uses the first selected published product with an image. An original decorative dial fills that space when no catalog photo is available. Social metadata uses no unapproved photography.
- Lint, strict TypeScript and production build passed. Chrome at 360 px and 1440 px with reduced motion verified the catalog CTA, product and category links, metadata, empty data and API retry with fixtures. Live Cloudinary imagery remains unverified.
- Scope: home hero, curated products/categories, final public navigation, copy and responsive refinements.
- Files: `client/app/page.tsx`, home components/content, tests and home spec.
- Done when: approved brand assets/copy are used, all links work, responsive and reduced-motion reviews pass.

### T11 — Optional watch viewer (ready for review)
- Added an opt-in CSS 3D illustration with no external assets, new dependencies, or continuous animation. It uses a static view for reduced motion and unsupported CSS 3D.
- Lint, strict TypeScript and production build passed. Chrome checks at 360 px and 1440 px covered opening and closing, keyboard rotation, reset, switching reduced motion while open, and horizontal fit.
- Scope: consider a 3D product viewer or scroll-driven storytelling only if approved and performance/accessibility budget allows.
- Files: isolated client components/assets, design notes, tests, affected page spec.
- Done when: core tasks remain unaffected, reduced motion has a static fallback, and performance is measured. This task may be dropped.

Each implementation slice follows its spec, tests, desktop/mobile screenshots, Impeccable critique/audit, progress update, conventional commit, and approval gate.

## Local end-to-end review

- Ran the built Next.js storefront, Express API and an isolated MongoDB replica set locally. Lint, strict typecheck and production build passed.
- Chrome at 390 px and 1440 px verified browsing, product detail and viewer, cart, anonymous checkout, retry after a lost response, and a receipt without customer contact details. Staff published a product, processed the resulting orders, archived the product, and signed out across tabs.
- Fixed duplicate sign-out navigation caused by concurrent session checks and logout broadcasts. The repeatable browser check verifies one redirect in the initiating tab and session revocation across tabs.
- The run used synthetic records and mocked Cloudinary endpoints. Deployed configuration and live Cloudinary delivery were outside this local review.
