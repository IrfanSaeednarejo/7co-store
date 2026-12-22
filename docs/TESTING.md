# Testing strategy and definition of done

## Phase 8 local gates

Run `npm run test:workflow` against a local replica set for exact SKU/name/specification and taxonomy discovery, special-character handling, combined filters, 20-item cart validation bound, archived products, 120-SKU MongoDB inventory paging, read-only discrepancy and legacy reporting, amount aggregates, date rejection, empty periods and authorization. Run the expanded `node scripts/local-e2e.mjs` for three-watch comparison, limit, missing published product, mobile reduced motion, cart/checkout, staff reconciliation/reporting pages, dashboard links, and Phase 4–7 lifecycle. Run the existing inventory, delivery, reservation and shipment suites plus lint, strict typecheck, build and `git diff --check`.

Performance measurements from the workflow suite are local wall-clock API timings on synthetic records, not production latency. Keep the raw measurement and dataset size in PROGRESS. The old cart verification used one request per distinct line; the new path uses one request per 20 lines. Inventory no longer transfers all matching products to application memory. Exact search and aggregation may still need production index/query-plan review, especially after replacing the Product text index.

## Phase 7 local gates
Build shared/server/client, set `SEVENCO_MONGOD` to a local MongoDB 8.0 executable, then run `npm run test:shipment`. The suite uses a temporary single-node replica set and synthetic staff, products and orders. It checks dispatch accounting, duplicate/concurrent mutations, rollback, cancellation competition, delivery, failure, reattempt, inspected sellable and damaged returns, limits, authorization, tracking privacy and historical orders. Run `npm run test:inventory`, `npm run test:delivery`, `npm run test:reservation`, `node scripts/local-e2e.mjs`, `npm run lint`, `npm run typecheck`, `npm run build` and `git diff --check`. Record each actual result; a build does not substitute for browser or transaction verification.

## Test layers
- **Schema/unit:** shared Zod schemas, money formatting, filtering/query parsing, order-status transitions, and domain helpers.
- **Server integration:** Express routes against an isolated test database; verify validation, authorization, search/pagination, server-calculated order totals, immutable snapshots, Cloudinary-signature limits, and safe errors.
- **Client component:** accessible forms, cart state, filter state, dialogs, image management, and failure/empty/loading states.
- **End to end:** Playwright coverage for browse → detail → cart → order request → confirmation, plus admin login → order review/status change and product create/edit/image upload.
- **Visual/responsive:** capture and review desktop (1440 px) and mobile (390 px) screenshots for each completed slice; cover reduced-motion mode and long text/empty/error cases.
- **Accessibility:** keyboard-only flows, focus order/return, labels and errors, landmarks/headings, status announcements, AA contrast, target sizes, and reduced motion.

## Local end-to-end review
Phase 6: build shared, server and client, set `SEVENCO_MONGOD` to a local replica-set-capable `mongod`, and run `npm run test:reservation`. The synthetic suite tests last-unit contention, multi-item rollback, concurrent duplicate keys, accepted retry after price/fee changes, cancellation and duplicate cancellation, injected reservation/movement failures, competing staff changes, legacy cancellation, archive conflicts and active-allocation accounting. The expanded `scripts/local-e2e.mjs` verifies 1440 px and 390 px checkout, staff confirmation and cancellation, allocation visibility, archive protection, and two browser sessions contending for the final unit. No production integration is claimed.
Phase 5 pricing regression: build workspaces, set `SEVENCO_MONGOD` to a local transaction-capable `mongod`, then run `npm run test:delivery`. The isolated suite covers controlled initialization, pricing calculation, stale fee, idempotent recovery, historical receipts, concurrent staff updates, zero fee and reservation-aware order pricing. The original Phase 5 no-reservation behavior is historical; Phase 6 checkout now allocates stock. `scripts/local-e2e.mjs` covers desktop/mobile cart, checkout, receipt and staff processing plus delivery settings and stale-fee acknowledgement. Set `SEVENCO_CHROME` if Playwright's bundled browser is absent. These are synthetic local checks, not production integration.
Phase 4: build workspaces, set `SEVENCO_MONGOD` to a local transaction-capable `mongod`, then run `npm run test:inventory` for isolated API/model checks. `scripts/local-e2e.mjs` now builds its browser client against its temporary local API and covers opening balance, restock, storefront, checkout, admin and mobile/desktop regressions. Test data is synthetic; the integration runner starts a temporary replica set and removes its own temporary files.

Build the workspace, set `SEVENCO_MONGOD` to a local MongoDB server executable, and run `node scripts/local-e2e.mjs` from the root. Set `SEVENCO_CHROME` to an installed Chrome executable if Playwright Chromium is unavailable. The runner uses a temporary single-node MongoDB replica set, random staff credentials, synthetic orders, and mocked Cloudinary endpoints. It starts and stops its own services.

## Test data and boundaries
- Use synthetic products, staff users, and order requests in an isolated test database. Never use real customer data or production Cloudinary credentials.
- Cloudinary tests mock signing/upload responses; a manual sandbox upload is only used if configured credentials and user approval are available.
- Do not make live payment calls; payments are out of scope.

## Definition of done for a slice
- It meets the approved page spec and acceptance criteria.
- Relevant lint, strict typecheck, schema/unit, server integration, and end-to-end checks pass. Report any blocked check and its cause.
- Responsive screenshots and accessibility review are complete; findings from Impeccable critique/audit are addressed or explicitly accepted.
- API errors and loading/empty/success states are covered; no secret or unapproved customer data appears in logs or browser payloads.
- `docs/PROGRESS.md` is current and changes are committed with a conventional commit only at the slice gate after the required approval.
# Phase 9 local readiness checks

Set `SEVENCO_MONGOD` to a local transaction-capable MongoDB executable and `SEVENCO_CHROME` to local Chrome where needed. Run `npm run lint`, `npm run typecheck`, `npm run build`, all five `test:*` integration scripts, `npm run test:index-readiness`, `node scripts/local-e2e.mjs`, and `git diff --check`. The index script creates and removes its own isolated replica set; it tests old/new Product text search, exact SKU equality and rollback. The workflow suite corrupts isolated fixtures after normal reporting checks to verify invalid balances, orphaned active allocations and duplicate `(orderId, productId)` diagnostics without inventory repair. Local browser checks are not a screen-reader or physical-device audit. See [Phase 9 readiness](PHASE9_READINESS.md) for limitations and controlled procedures.
