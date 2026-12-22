# Sevenco Store — project handoff for a new Codex chat

## Current Phase 9 handoff (2026-12-22)

Phase 9 was authorized as application-only hardening. The owner confirmed existing Vercel, Railway, MongoDB Atlas and Cloudinary connections; provider inspection/configuration, deployment, pushing and repeat live integration checks were excluded. At recovery, `main` HEAD was `24093515c077713ea25e40df3eb52cb920cc47b4`; three further commits appeared externally during verification, ending at `b8b1545ab2ceadc6292fa101a9a1d5b940261f63`. These commits also captured some concurrently written Phase 9 diagnostics and index rehearsal. Preserve them and the remaining uncommitted documentation/reconciliation changes. No commit or push was initiated in this session. Verify HEAD and status before further work.

Phase 9 adds protected read-only invalid-balance, orphaned-active-allocation and duplicate-allocation diagnostics to `/admin/reconciliation`; synthetic tests prove detection without repair. It bounds private tracking reads to 5 seconds and adds `npm run test:index-readiness`, which rehearses Product text-index replacement and rollback on an isolated 250-product replica set. See `docs/PHASE9_READINESS.md` for staff, migration, recovery and rollback procedures. No production inventory, index or provider setting was changed.

Local lint, typecheck, build, inventory/delivery/reservation/shipment/workflow suites, index rehearsal and desktop/mobile browser suite passed. `npm audit --omit=dev --offline --json` showed zero advisories in local cache only. PROGRESS records actual timings and limitations. Real physical counts, legacy commitments, reserved differences, production backup/restore and authorized text-index migration remain the release gate. Full screen-reader/physical-device and provider log checks were not performed. Phase 10 is visual redesign and must preserve current business contracts.

Final recorded working tree: 10 modified tracked files (`DECISIONS.md`, API/data model/deployment/handoff/progress/testing/reconciliation page docs, `server/src/routes/admin-inventory.routes.ts`, `shared/src/inventory.ts`) and one untracked runbook (`docs/PHASE9_READINESS.md`). `git diff --check` exited 0 with line-ending warnings only. Inspect `git status` again before any future change.

## Start here

### Current Phase 8 handoff (2026-12-22)

- Branch `main` started this phase at `3ac9c6ce053f867c76d7bdc53bc7eae51794bc51` with Phase 7 uncommitted. During Phase 8, four Phase 7 commits appeared, ending at `326ea2cd652964d8c07d503c8f5b1aefacf59cac`. Preserve these commits and the current uncommitted Phase 8 changes. No Phase 8 commit or deployment was made.
- Phase 8 adds exact SKU/name and weighted catalog search, three-watch anonymous comparison at `/compare`, bounded cart batch verification, MongoDB-side inventory paging/summary, read-only `/admin/reconciliation`, `/admin/reporting`, improved shipment queue filters and dashboard links, and a copyable private tracking link. D-015 and the new API, data model, architecture, page-spec and testing sections define the behavior.
- Local checks passed: lint, strict typecheck, full build, inventory/delivery/reservation/shipment integration suites, new `npm run test:workflow`, expanded desktop/mobile `node scripts/local-e2e.mjs`, and `git diff --check`. The synthetic workflow suite uses 120 matching SKUs and reports raw local timings; PROGRESS has the numbers and limitations.
- Reconciliation identifies Product reserved balances that differ from active allocation sums, unverified opening stock, and open legacy orders. It never repairs records. Each list shows at most 100 examples while counts cover all. Staff must review cases individually before rollout.
- Production blocker: the Product text index changed. MongoDB permits one text index per collection, so Phase 9 must rehearse replacement against a backup and verify explain plans, index size, and rollback. Order status-history, shipment timestamp and queue indexes also need production-like review.
- Other Phase 9 blockers: reconcile all historical commitments and reserved-balance differences; verify tax configuration, transaction-capable Atlas setup, deployment secrets and Cloudinary, private tracking log/referrer behavior, recovery procedure and live end-to-end flows. Do not infer historical shipments/reservations or enable expanded checkout for shoppers until these are resolved.
- Phase 8 remains local only. Do not deploy, modify production inventory, commit without the project gate approval, or start Phase 9 from this handoff. Phase 10 visual redesign requires a separate owner discussion.

### Current Phase 7 handoff (2026-12-22)

- Starting branch was `main`; `.git/refs/heads/main` was `3ac9c6ce053f867c76d7bdc53bc7eae51794bc51`, newer than the Phase 6 handoff's `64800423`. The intervening commits contain Phase 6. No Phase 7 commit or deployment was made. Git is installed at `C:\Users\7cost\AppData\Local\Programs\Git\cmd\git.exe`; working-tree status and `git diff --check` were verified with a command-scoped safe-directory setting.
- Phase 7 source now includes `Shipment`, consumed reservation state, dispatch and return movements, transactional staff preparation/dispatch/delivery/failure/return endpoints, cancellation/preparation coordination, staff shipment pages, dashboard indicators and private customer tracking. See D-014 and the Phase 7 entries in API, DATA_MODEL, ARCHITECTURE and TESTING. Existing immutable order and pricing snapshots are preserved.
- Phase 7 local verification passed on 2026-12-22: lint, strict TypeScript, production build, shipment/inventory/delivery/reservation integration suites, desktop/mobile browser regression and `git diff --check`. Results are recorded in PROGRESS. The working tree remains uncommitted; wait at the Phase 7 approval gate before Phase 8 or a commit.
- Production blockers: reconcile each outstanding legacy order commitment and any unmatched reserved Product balance; do not infer a shipment for historical orders. Review tracking edge logs/rate limits and rehearse transaction recovery in a nonproduction replica set. No production records were touched; do not enable the expanded workflow for real shoppers.
- Remaining phases: Phase 8 workflow optimization, Phase 9 production readiness/deployed verification, Phase 10 separate owner discussion for visual redesign. Stop after Phase 7 verification and approval gate; do not begin Phase 8 from this handoff.

**Phase 6 update:** Transactional order allocation and cancellation were implemented and locally verified on synthetic replica-set data. D-013 and the Phase 6 progress, architecture, API, data model and testing entries describe the current source. The working tree retains uncommitted Phase 5 and 6 changes. Do not deploy or modify production records; staff must review historical open commitments and aggregate reservation mismatches before any future rollout. Phase 7 dispatch, shipment and returns are outstanding.

**Phase 5 update:** Local delivery pricing is implemented without deployment. D-012 and the Phase 5 entries in PROGRESS, API, DATA_MODEL and TESTING describe the policy, checkout and historical compatibility. Authorized staff explicitly initialize the default policy; startup never does. Keep the expanded checkout off real shopper traffic until Phase 6 transactionally reserves stock. Deployment steps below are historical and do not authorize production changes in this phase.

**Phase 4 update (newer than the deployment instructions below):** The local inventory foundation is implemented and locally verified. Consult D-011, `docs/pages/admin-inventory.md`, and the Phase 4 entry in `docs/PROGRESS.md`. Do not release Phase 4 to real shoppers: checkout still does not reserve stock. Phase 5 adds fixed delivery pricing; Phase 6 must add transactional checkout reservations before rollout. The previous-cycle deployment notes below are retained as historical context.

Historical pre-Phase-4 handoff: the project is an anonymous watch ecommerce storefront with a protected staff workspace. Its earlier development slices were locally reviewed and a deployment plan was prepared. Deployment instructions below reflect that earlier cycle; the Phase 4 rollout gate above takes precedence. The user previously selected Railway instead of Render for the Express host.

- Local workspace: `C:\Users\7cost\Downloads\7co` (Windows, PowerShell).
- GitHub repository: https://github.com/IrfanSaeednarejo/7co-store
- Branch: `main`.
- Latest known pushed revision: `080aef5` (chore: switch API deployment to Railway). Preceded by `b717479` (complete storefront and prepare hosting deployment).
- At handoff creation, the working tree was clean before this document was added. Verify current Git status and remote HEAD, since the user may have changed files or deployed since then.
- Brand: **Sevenco Store**. Currency: **PKR**, represented as integer paisa.
- Target hosts: **Vercel** (Next.js), **Railway** (Express API), **MongoDB Atlas** (database), **Cloudinary** (image storage).
- User said they were signed in to Vercel, Railway, MongoDB Atlas and Cloudinary. Last dashboard observation showed Railway's Sevenco Store workspace on a trial, and a project tab named `generous-trust` (its repository/service configuration was not confirmed). Vercel was still showing mandatory phone/SMS verification. Confirm current state rather than assuming these observations are still true.
- The local `server/.env` exists and contains environment-variable keys for MongoDB, admin sessions and Cloudinary. Values have not been verified. It is ignored by Git. Never print or commit secrets. There was no `client/.env.local` when checked.
- **No live deployment or live end-to-end result has yet been confirmed.** The app was built and tested locally. The latest Railway Dockerfile has not been built or verified in Railway.

## Read the project files first

| File | What to find there |
|---|---|
| `AGENTS.md`, `PERMISSIONS.md` | Operating instructions, permissions, review gates, security and accessibility quality bar |
| `PRODUCT.md`, `DESIGN.md`, `DECISIONS.md` | Product brief, dark editorial design direction, approved and provisional decisions |
| `docs/PROGRESS.md` | Full slice history and local verification results. Some older entries say "ready for review" or pending the next slice; user subsequently approved all implementation and local verification. |
| `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/API.md` | Architecture, model fields, API contract |
| `docs/PAGES.md`, `docs/pages/*.md` | 15 original page specs and acceptance criteria |
| `docs/reference-audit/` | Six documents covering Furlan Marri reference architecture, proposed design system, page breakdown, interactions, technical architecture and roadmap |
| `docs/TESTING.md` | Verification methodology and local E2E runner |
| `docs/DEPLOYMENT.md` | Current Vercel/Railway/Atlas/Cloudinary deployment instructions |
| `docs/ADMIN_SETUP.md` | Staff provisioning, environment and session configuration |
| `docs/ADMIN_CATALOG.md` | Media upload policy, publishing and archive rules, replica-set requirement |

The design reference was https://www.furlanmarri.com/ (editorial, product-focused luxury watch experience). The audit used public content and page hierarchy. Exact reference fonts and live interactive behavior were not fully verified. Use an original Sevenco identity and images; do not copy proprietary branding, photography, or text. The locally installed Impeccable skill is at `.agents/skills/impeccable/SKILL.md`; its Codex hook is project-scoped and previously approved. Apply it if modifying design. The user earlier requested `/impeccable doctor`; findings were recorded in progress notes. The reference audit is planning evidence, not a request to implement additional unapproved features.

## Product rules and architecture

- npm workspace monorepo: `client/` is Next.js App Router, React, Tailwind and TypeScript; `server/` is Express, Node.js, Mongoose and TypeScript; `shared/` is the common Zod schemas and inferred types.
- Anonymous shoppers browse watches, maintain a browser-local cart and submit an order request for staff to handle. No online payments, customer accounts, reviews, or wishlists. Staff confirm availability, delivery charges and taxes; the saved subtotal is merchandise only. Checkout does not reserve or decrement stock.
- Dark, understated brass accent, serif display headings, reusable controls, original product photos when available, accessible labels, keyboard support, reduced motion and responsive layouts.
- Currency is shown as PKR and stored/calculated in integer paisa; subtotal calculation uses server-side current product data.
- Order requests have immutable item/price snapshots, a high-entropy receipt reference, and unique idempotency keys protecting concurrent/retried submissions. Public receipts omit customer/delivery details and private notes.
- Staff status workflow is New → Reviewed → Confirmed → Fulfilled; Cancelled is allowed before fulfillment. Final statuses are terminal. Every update checks the expected current status, records actor/time and supports safe mutation retry. No automated payment, inventory change or messaging is caused by status updates.
- Staff authentication uses scrypt hashes, opaque HttpOnly SameSite=Strict cookies, Secure in HTTPS, server-side session hashing and revocation, CSRF tokens and exact-origin checks for writes. Defaults are 30 minutes idle, eight hours absolute. All protected API routes check the session. Provision staff via the interactive command; no default credentials exist.
- Catalog management supports create/edit/publish/archive of products, categories and brands. Publishing requires active brand and category, short description and verified images with alt text. Linked taxonomy cannot be archived while unarchived products reference it. Revision guards reject stale writes. Transactions protect product/taxonomy references, so MongoDB must be a replica set.
- Cloudinary images use server-generated SHA-256 signed requests and staff-bound verification. Allow JPEG, PNG and WebP; up to eight attachments per product, 8 MiB and 6,000 px per side. The server verifies the actual asset and records canonical URLs. Unattached/detached assets remain available for manual cleanup. Do not expose the API secret to the browser.
- The optional watch viewer is a generic CSS 3D illustration, clearly labeled, not an accurate per-SKU 3D model. It is opt-in, keyboard/touch controllable, has a static reduced-motion fallback, and adds no third-party model/rendering dependencies.

## Implemented routes and where to work

| Feature | Location |
|---|---|
| Homepage and CSS hero | `client/app/page.tsx`, `client/app/home.module.css` |
| Catalog browsing | `client/app/catalog/`, `client/lib/catalog-data.ts`, `server/src/routes/catalog.routes.ts` |
| Product detail, gallery and 3D | `client/app/products/[slug]/`, `client/lib/product-data.ts` |
| Cart, quantity and price verification | `client/components/cart/`, `client/lib/cart-handoff.ts`, `client/app/cart/`, `client/app/api/cart/` |
| Checkout and confirmation | `client/app/checkout/`, `client/app/order-confirmation/[reference]/`, `client/app/api/orders/`, `server/src/routes/order.routes.ts`, `server/src/models/order-request.ts` |
| Admin authentication | `client/app/admin/login/`, `client/lib/admin-session.ts`, `client/app/api/admin/auth/`, `server/src/auth/`, `server/src/routes/admin-auth.routes.ts`, `server/src/models/admin.ts` |
| Admin orders | `client/app/admin/orders/`, `client/components/admin/workspace.tsx`, `server/src/routes/admin-orders.routes.ts` |
| Admin catalog/media | `client/app/admin/products/`, `client/app/admin/categories/`, `client/app/admin/brands/`, `client/components/admin/catalog/`, `client/app/api/admin/catalog/`, `server/src/routes/admin-catalog.routes.ts`, `server/src/routes/admin-uploads.routes.ts`, `server/src/models/catalog.ts`, `server/src/models/catalog-asset.ts` |
| UI shared components | `client/components/ui/`, `client/components/storefront-header.tsx`, `client/app/globals.css`, `client/tailwind.config.ts` |
| Shared schemas | `shared/src/` (catalog, order, admin auth/orders/catalog schemas) |
| Server entry and middleware | `server/src/app.ts`, `server/src/server.ts`, `server/src/config/env.ts`, `server/src/middleware/` |

Public: `/`, `/catalog`, `/products/[slug]`, `/cart`, `/checkout`, `/order-confirmation/[reference]`. Staff: `/admin/login`, `/admin`, `/admin/orders`, `/admin/orders/[id]`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit`, `/admin/categories`, `/admin/brands`. There is a noindex standalone component-review route at `/design-review`.

API is mounted at `/api/v1`. Health: `/health` and `/health/ready` (the latter returns 503 if MongoDB is unavailable). Browser writes to Next.js relay endpoints and the relay forwards authenticated requests to Express. This makes the session cookie first-party to Vercel even though Express runs on Railway.

## Local development and verification

Node was installed at `C:\Program Files\nodejs\node.exe`. If PowerShell PATH is stale or npm.ps1 is blocked by execution policy, use:

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm.cmd ci
npm.cmd run build --workspace=@sevenco/shared
npm.cmd run dev:server
# In another terminal:
npm.cmd run dev:client
```

Root scripts: `npm run lint`, `npm run typecheck`, `npm run build`. The full local E2E script is `scripts/local-e2e.mjs` and starts/stops its own Next.js, Express and isolated MongoDB replica-set instances. The test uses randomized synthetic staff credentials and mocked Cloudinary endpoints. For example, after building:

```powershell
$env:SEVENCO_MONGOD = 'C:\path\to\mongod.exe'
$env:SEVENCO_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node scripts/local-e2e.mjs
```

A MongoDB Community 8.0.40 executable was previously downloaded to the real Windows TEMP directory in `sevenco-catalog-mongo-8040\mongodb-win32-x86_64-windows-8.0.40\bin\mongod.exe`; the sandbox TEMP may be different. Check availability or use a locally installed mongod. Temporary MongoDB instances from prior verification were stopped.

The last complete end-to-end run passed desktop (1440px) and mobile (390px), including staff create brand/category, mock signed upload and publish, browse/search/detail/3D, cart, anonymous checkout, required field validation, deliberately lost submission response and safe retry, receipt privacy, staff notes/status changes, archive and two-tab signout. A duplicate signout-navigation race was fixed in `client/components/admin/workspace.tsx`; rerun passed. Lint, strict typecheck and production builds passed. There are also earlier per-slice screenshots in the old Codex visualization workspace, but the repeatable runner and source are primary evidence.

## Deployment — continue from here

1. Check git status/remote and the signed-in dashboards. The user authorized deployment to their own accounts. Previous browser access was intermittent: extension-based browser access reported unavailable; the supported native Brave app surface showed the dashboards, but user interaction sometimes interrupted it. Do not bypass browser permission restrictions; use supported dashboard interaction or authorized CLI login. Prefer real services via their dashboards/CLI over unrelated site-builder plugins.
2. Finish Vercel phone verification if it is still pending. It is a user-required SMS step. Once done, import the GitHub repo into Vercel, set Root Directory to `client`, enable source files outside it, use Next.js and Node 24. The `client/vercel.json` build invokes shared build first, then client. Reserve/confirm the Vercel HTTPS domain. Vercel's account/plan and any billing changes must be chosen by the user.
3. Inspect the Railway project tab `generous-trust` or the workspace Projects list. It may already contain a service; avoid duplicates. Railway initially needed GitHub connection. Ensure the GitHub App is authorized for this repository. Import `IrfanSaeednarejo/7co-store`, branch main, root `/`, with the root `Dockerfile`. The Dockerfile builds shared and server in a Node 24 image, prunes dev dependencies and runs as non-root. The `.dockerignore` excludes environment files. Set healthcheck path `/api/v1/health/ready`, generate a public HTTPS domain, verify the service actually deploys. Railway showed trial credit (30 days or $5) at last observation; don't upgrade or incur unexpected cost without permission. Render was explicitly replaced and its `render.yaml` removed.
4. Confirm Atlas cluster and intended database. Use a transaction-capable cluster, an app database user scoped to the Sevenco database, and appropriate network access allowing the Railway service. Prefer narrow outbound IP access where available; ask before choosing a broader network-access policy if the hosting plan cannot provide static egress. Use the connection string in Railway secret variables. Verify readiness after configuration.
5. Set the following variables in **Railway** (do not put secrets into Vercel or Git). Existing ignored `server/.env` may contain user-provided values; check for required names and appropriate environment without printing secret values.

| Railway variable | Value |
|---|---|
| `NODE_ENV` | `production` (Dockerfile sets this) |
| `CLIENT_ORIGIN` | Exact HTTPS Vercel storefront origin, no trailing slash |
| `MONGODB_URI` | Atlas database connection string |
| `ADMIN_SESSION_SECRET` | Unique strong random secret, at least 32 chars |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary provider API key |
| `CLOUDINARY_API_SECRET` | Cloudinary provider API secret |
| `ADMIN_SESSION_HOURS` / `ADMIN_IDLE_MINUTES` | Optional defaults 8 / 30 |
| `PORT` | Railway provides this automatically |

6. In **Vercel**, set `NEXT_PUBLIC_API_BASE_URL=https://<railway-domain>/api/v1` and `ADMIN_APP_ORIGIN=https://<vercel-domain>`. That origin must match Railway's `CLIENT_ORIGIN`. Rebuild/redeploy after modifying public variables. If preview protection or default deployment URL differs, use the explicitly intended domain. API must be reachable over HTTPS. Confirm both hosts are running the same latest source revision.
7. Provision a staff user for review from an authorized terminal using `npm run build --workspace=@sevenco/shared` then `npm run admin:create --workspace=@sevenco/server`. The command uses `server/.env` or environment and prompts for password with hidden echo; confirm database target before running. Use a dedicated test staff record and do not share the password in chat.
8. Run `node scripts/deployed-smoke.mjs https://<vercel-domain> https://<railway-domain>` for read-only live health, storefront shell, checkout shell and signed-out admin guard verification. It does not replace live browser E2E.
9. With the dedicated verification data/account, execute the live browser journey: create active brand/category → upload an authorized test image to Cloudinary → create and publish a clearly named test watch → confirm homepage/catalog/detail and real image delivery → add to cart → submit anonymous checkout using synthetic contact/address details → confirm receipt, PKR totals and duplicate protection → admin lookup, note, status transition → archive test product → verify public 404 → sign out and check session revoked. Confirm no private data appears in public receipt, and test desktop/mobile. Avoid test orders against real inventory or real customer data. Clean up only test records where authorized; archives are deliberate history.
10. Record live URLs, service revisions, verification outcome and any blockers in `docs/PROGRESS.md` / `docs/DEPLOYMENT.md`. Give the user a concise final status and stop before unapproved expansions or spending.

## Deployment readiness and known caveats

- The code and initial deployment configuration were committed/pushed successfully; the latest Railway Dockerfile replaced Render's Blueprint. There is no verified live URL at handoff.
- No actual Cloudinary transfer was tested locally; previous tests used mocked responses. Cloudinary credentials and actual upload/delivery must be verified on deployed site.
- Production network routing, trusted proxy/IP handling and throttling at the final hosting topology need review. The API's connection IP limiter currently sees relay addresses, which can create shared rate limits under concurrent traffic. Avoid blindly trusting proxy-provided headers.
- Actual brand/product photography, operational shipping/tax policy, retention policy, final domain and launch readiness still require user-provided content or decisions. The current checkout deliberately leaves delivery and tax confirmation to staff.
- Local production builds ran on the available Node version; host Dockerfile uses Node 24. Verify container build and deployed runtime, as they have not been tested here.
- Do not copy credentials from screenshots or expose local .env values. Only enter secrets into the intended provider's secure configuration UI/CLI. Keep `.env.example` safe and secrets outside git.
- The user wants work to continue end to end and prefers minimal interruption. Proceed with already-authorized in-scope work; ask only when account authentication, billing, secrets, materially ambiguous product choices or other genuine blockers require their participation.

## Prompt to paste in a new Codex chat

> Continue Sevenco Store from the existing repository at C:\Users\7cost\Downloads\7co. Read AGENTS.md, PERMISSIONS.md, docs/HANDOFF.md, docs/DEPLOYMENT.md, docs/PROGRESS.md, docs/ADMIN_SETUP.md and docs/ADMIN_CATALOG.md first. All development slices and local end-to-end verification are approved. The current task is deployment to Vercel (storefront), Railway (Express API), MongoDB Atlas and Cloudinary, then deployed end-to-end verification of storefront, anonymous checkout and admin workflows. The latest known GitHub revision is 080aef5. Check current dashboard and repository state before continuing. Vercel SMS verification was previously pending, and Railway may have an existing project called generous-trust. Do not redo implemented features. Protect all secrets, use synthetic test data, and report only verified outcomes. Continue until deployment and live verification succeed or a specific blocker needs my action.
