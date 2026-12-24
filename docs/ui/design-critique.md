# Storefront review ? 2026-12-24

## Independent Impeccable homepage critique

Two independent sub-agents reviewed the homepage: one used the Impeccable design rubric without detector output, and the other ran detector/browser checks independently. **Design-specificity verdict: fails the master brief's distinctive, product-specific art-direction bar.** This is a design judgment, not an accessibility or performance score. The current split hero, headline, grid, text categories and comparison callout are clear but could be adapted to many unrelated stores.

### Findings

| ID | Severity | Finding and status |
| --- | --- | --- |
| F1 | P1 | The overall homepage composition lacks a recognizable watch/store-specific point of view. A new product-grounded editorial direction is needed, subject to the existing slice approval process and real assets. |
| F2 | P2 | When hero imagery is missing, the large wordmark fallback consumes significant mobile space before discovery. A more compact treatment requires a design refinement that also protects layout stability. |
| F3 | P2 | A failed image response left a broken hero image. Reproduced with synthetic 503 images and fixed locally with a visible fallback and preserved product link. Storefront listing/related/comparison images received corresponding failure fallbacks; see verification below. |
| F4 | P2 | The hero draws its image from the same six products shown directly below, so a featured item can repeat. Distinct curation needs a supported data rule and should not invent popularity or availability. |
| F5 | P2 | Mobile search and cart are visually icon-only, though they have accessible names. First-time discoverability requires real-user evaluation; verified support content is not available. |
| F6 | P3 | The homepage renders an unbounded text category list. A long taxonomy could dominate the page; this has not been tested with production catalog sizes. |
| F7 | P2 | Storefront tokens and the same Inter font are declared in multiple CSS modules. Scoping protects admin but increases drift risk; any consolidation needs a storefront-only regression review. |
| F8 | P2 | `/design-review` is a noindex internal sample-data showcase but is publicly reachable. Its intended exposure needs a product decision; no access change has been made. |

Strengths: the primary browse action is immediately visible; product cards use current catalog data and expose comparison without hover; native controls and reduced-motion styles support core flows. Cognitive-load assessment: moderate, with potential issues around the empty-media first viewport and several simultaneous product choices. Persona risks: a mobile shopper must scroll past empty hero media, a new shopper must infer icon meanings, and a keyboard/screen-reader user still needs broader end-to-end verification.

Provisional Nielsen scores (0?4, homepage): visibility of status 3; real-world match 3; user control 3; consistency 3; error prevention n/a; recognition 2; efficiency n/a; aesthetics 2; recovery 3; help n/a. Total 19/28 across applicable heuristics. These scores are qualitative and do not claim conformance.

### Detector and run notes

`impeccable detect --json` reported no findings for `client/app/page.tsx` and for a local homepage at 390x844 and 1440x900. The independent browser assessment saw no horizontal page overflow or page errors at 390x900 and 1440x900. It used the configured API in read-only mode and displayed one product; whether that endpoint was production is unconfirmed. A single console 404 did not recur on follow-up. No customer content or screenshot from that run was retained. The requested synthetic-only environment was therefore not fully established for that independent run; no write or order was made. Detector output does not establish good design or accessibility. No visual overlay was injected in the delegated read-only assessment. The reviewer stopped its server and removed its temporary captures; no ignore file was found. Full Impeccable context initialization previously failed, and no finish-review verdict is claimed.

## Vercel skill review

Installed official `react-best-practices`, `web-design-guidelines`, and `composition-patterns` project-locally. The web-guideline snapshot SHA-256 matched the skill's pinned hash. Reviewed the homepage, catalog, product, cart, checkout, comparison, header and tracking patterns against their bundled guidance. Positive evidence: catalog fetches are parallel (`client/app/catalog/page.tsx`); product reads use request-scoped React cache (`client/lib/product-data.ts`); cart state is exposed through context (`client/components/cart/cart-context.ts`); forms use labels/autocomplete and focused validation (`client/app/checkout/view.tsx`); comparison has a focusable scroll region (`client/app/compare/view.tsx`).

Actionable observations: `client/app/checkout/view.tsx` email field does not explicitly disable spellcheck; storefront CSS modules repeat token values and font declarations; product loading uses no route-level skeleton because a streaming boundary changed real 404 status to 200. These are scoped review findings, not proof that every Vercel guideline passed. The user excluded ui.sh; it was not installed or used.

## Automated accessibility and performance

Axe-core 4.14.1 produced zero reported WCAG-tagged violations on locally rendered home, catalog, empty comparison, synthetic cart, synthetic checkout, tracking entry and public 404, plus synthetic product, receipt and tracking detail. Open mobile menu and search produced no reported violations but each had one incomplete color-contrast check; open cart drawer and catalog filter returned no violations or incomplete checks. Data-backed pages used synthetic API responses. Automated scans do not establish WCAG 2.2 AA conformance; physical devices, screen readers, zoom, full keyboard flows and broader state coverage remain open.

One local unthrottled homepage sample with an empty catalog gave LCP observer values of 1,120 ms at 390px and 2,920 ms at 1440px; accumulated layout-shift values were 0.052 and 0.015 respectively. These are preliminary single laboratory samples, not field Core Web Vitals, and INP was not measured. No production performance claim can be made.

## Regression and release gaps

Standalone typecheck, lint and build passed locally. The full isolated MongoDB workflow/inventory/delivery/reservation/shipment suites were not rerun: a local `mongod` executable was not found in the checked locations. Prior dated results in `docs/PROGRESS.md` are historical, not this review's results. Admin footer exclusion was checked in prior slice tests; a complete authenticated before/after admin visual and behavioral comparison remains open. Real product image delivery, live catalog correctness, production release gates and full checkout integration remain unverified. No deployment or real transaction was performed by this review.

Questions skipped: the user requested autonomous review; design direction and pending approval are addressed in the slice proposal.


## Regression follow-up ? 2026-12-24

The MongoDB 8.0.40 binary was located at the path recorded in `docs/HANDOFF.md`. Fresh isolated synthetic runs passed `test:inventory`, `test:delivery`, `test:reservation`, `test:shipment`, `test:workflow`, and `test:index-readiness`. The 250-product index rehearsal used an isolated replica set and included rollback; it is not a production migration. The workflow's single local samples were SKU API 14 ms, former full-list 4 ms / 120 records, paged API 14 ms / 20 records, reports 13 ms and shipment metrics 11 ms; these are not production latency claims.

The full `scripts/local-e2e.mjs` run initially failed because its search locator matched the redesigned header button before catalog navigation. The test now waits for `/catalog` and selects the searchbox; the rerun passed desktop 1440px and reduced-motion mobile 390px storefront, guest checkout, lost-response retry, stale delivery acknowledgement, stock contention, staff workflows, shipment and private tracking. It used a temporary local MongoDB replica set, synthetic orders and mocked Cloudinary endpoints. No production data or real transactions were used.

A standard build and lint passed after the isolated run; `git diff --check` passed. These results supersede only the earlier statement that the integration suites were not rerun. Real photography, field performance, full assistive-technology testing, and authenticated admin before/after visual comparison remain open.


## Admin isolation follow-up

A source comparison against pre-redesign revision `6a29557` found no differences in `client/app/admin`, `client/components/admin`, global CSS, root layout or Tailwind configuration. Shared storefront header and cart components changed; the pre-existing header/footer admin exclusion was retained and cart styles are scoped away from admin. The isolated full browser suite exercised synthetic staff login, catalog management, inventory, orders, shipment and session revocation.

The saved `navbar-admin-unchanged.png` baseline and a fresh `admin-login-final-1440.png` local capture were visually compared: the login form, typography, colors and layout match; the older capture includes a development indicator absent from the production-mode capture. The fresh browser blocked external requests and had no session cookie. This checks unauthenticated login only, not a before/after visual comparison of every authenticated admin screen.
