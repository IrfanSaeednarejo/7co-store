# Navbar — Phase 10 specification

Status: spec approved by owner; navbar implemented locally and awaiting slice review. No deployment or commit performed.

## Purpose and scope

Give shoppers a clear route into the catalog, comparison, order tracking, search, and cart. Apply to all existing public storefront routes. Admin screens retain their current appearance, navigation, global typography, and tokens. Scope new styles beneath a storefront wrapper; do not replace global shared tokens used by admin.

Confirmed: Sevenco Store name; categories and brands together, only with products; desktop Compare and Track order links; these links inside the mobile menu; expandable search submitting to existing catalog search; sticky opaque header with 1 px divider; mobile panel below the header with scrolling and persistent search/cart access. No autocomplete, new API, reviews, discounts, or account controls.

## Research and baseline

- [Watches of Switzerland](https://www.watchesofswitzerland.com/) exposes search/cart alongside shopping destinations. Keep purchase utilities directly accessible.
- [Rolex](https://www.rolex.com/) groups watch families and service destinations inside navigation. Group discovery links rather than crowd the header.
- [TUDOR](https://www.tudorwatch.com/en) groups collections and watch types and exposes comparison. Preserve Sevenco's existing comparison route.

These are observed information structures, not claims about conversion performance. The original baseline was reviewed in the planning conversation: at 390 px the old header wrapped the name and tracking label. The `navbar-current-*` files were refreshed during implementation and no longer represent that baseline. Final captures: [desktop](screenshots/navbar-implemented-desktop.png), [mobile](screenshots/navbar-implemented-mobile.png), [mobile menu](screenshots/navbar-mobile-browse-top.png), [search](screenshots/navbar-mobile-search.png). Local catalog data failed during capture; populated menu captures use explicitly synthetic test fixtures.

## Content, routes, and data

| Item | Destination / behavior |
| --- | --- |
| Sevenco Store | `/`; text wordmark, no invented emblem |
| Watches | Toggle browse panel; panel begins with All watches → `/catalog` |
| Category | `/catalog?category=<encoded-slug>` |
| Brand | `/catalog?brand=<encoded-slug>` |
| Compare | `/compare` |
| Track order | `/track-order` |
| Search | Toggle search field; GET form to `/catalog` with `q` |
| Cart | Existing cart drawer trigger and current cart behavior |

Read `GET /api/v1/categories` and `/brands` through the current catalog configuration. Both currently return active entries without product counts. For each candidate use existing `GET /api/v1/products?category=<slug>&pageSize=1` or `?brand=<slug>&pageSize=1`; include only validated responses with `meta.totalItems > 0`. “With products” means published catalog products, including temporarily unavailable watches; it does not mean positive stock. Preserve endpoint ordering, do not infer associations from the first catalog page, and do not display counts.

Fetch only on first browse expansion, with at most four existence checks in flight. Reuse successful results for the mounted header session; cancel pending work on unmount. Long lists are processed in batches of 12 candidates with an explicit Load more control for further candidates. Insert confirmed links in source order; announce completion of a batch once, without moving focus. If a batch has no matches but more candidates remain, retain Load more. No unchecked or failed candidate is shown as a product-bearing entry. Retry only failed reads. This avoids loading an entire product catalog or creating a new API; the per-candidate request cost is an explicit tradeoff of the existing contract.

Search trims whitespace, limits input to the existing 100-character query limit, and URL-encodes the value through a native GET form. Empty submission goes to `/catalog`; nonempty submission goes to `/catalog?q=…`, resetting previous catalog filters. Preserve an unsubmitted draft while switching panels on the same page; clear it after navigation. No suggestions or result fetching in the header.

## Layout and breakpoint

Use a 50 rem (800 CSS px at the default root size) initial breakpoint, based on the fixed content budget: approximately 180 px wordmark, 300 px navigation links, 112 px search/cart targets, 96 px gaps, and 64 px outer gutters = 752 px. The extra 48 px avoids edge crowding. Below this width use the mobile composition; do not wait until labels wrap. This is a fit estimate, not a claim of a completed new-layout browser measurement. During implementation verify 799/800/801 px with the actual Inter font and adjust upward if the full row cannot fit without wrapping. Browser zoom naturally reduces CSS viewport width; text zoom must also remain usable.

Desktop: 72 px header row, maximum content width 1440 px, responsive gutters; opaque black, 1 px divider `#303236`. Mobile: at least 64 px row, 16 px gutters, wordmark and three 44 px utility targets. Allow the row to grow with text zoom; panel positioning uses its actual height. No transparent-on-hero variant.

```text
Desktop closed
┌────────────────────────────────────────────────────────────────────┐
│ Sevenco Store       Watches v  Compare  Track order   Search   Cart │
└────────────────────────────────────────────────────────────────────┘
Desktop browse open
│ All watches →                                           Close ×  │
│ Categories                      Brands                           │
│ [verified category link]        [verified brand link]              │
│ [verified category link]        [verified brand link]              │
│ [load/retry state as needed]                                      │
└───────────────────────────────────────────────────────────────────┘
Desktop search open (same header stays visible)
│ Search watches   [ Search by name or reference __________ ] [Go] × │
└───────────────────────────────────────────────────────────────────┘

Mobile closed
┌──────────────────────────────────────┐
│ Sevenco Store      Search Cart Menu  │
└──────────────────────────────────────┘
Mobile menu open — full width, bounded height
│ All watches →                 Close ×│
│ Categories                           │
│ [verified links, wrapping names]     │
│ Brands                               │
│ [verified links, wrapping names]     │
│ [Load more / Retry where needed]     │
│ Compare                              │
│ Track order                          │
└──────────────────────────────────────┘
Mobile search open
│ Search watches                       │
│ [ Search __________________ ] [Go]   │
│                               Close ×│
└──────────────────────────────────────┘
```

Panels use a flat raised surface, square corners, decorative 1 px edges. Search input and outlined controls use `control-border` #6B6E75. Desktop browse uses two equal columns; mobile uses stacked heading/list groups. Brand/category names wrap without ellipsis or horizontal scrolling, including unbroken text (`overflow-wrap:anywhere`). Never use fixed row heights for link text. All click targets are at least 44×44 px.

Header is sticky at the top. The panel sits immediately below it, with maximum height equal to the remaining dynamic viewport height, safe-area padding, and internal vertical scrolling. Keep the header utilities outside this scrolling region. On short desktop screens, the desktop panel also scrolls. Layer above page content but below the existing cart modal. Prevent panel scroll from chaining into page scrolling; do not lock the document for this nonmodal disclosure.

## Components and states

Suggested tree: `StorefrontHeader → HomeLink + DesktopNavigation + UtilityControls + BrowsePanel/SearchPanel`. Browse panel contains `AllWatchesLink + TaxonomyGroup[Categories, Brands] + MobileUtilityLinks`. Reuse the existing cart trigger. No change to pricing, comparison persistence, or cart state.

| State | Presentation and behavior |
| --- | --- |
| Closed | Header and utility controls only; panels hidden and absent from tab order |
| Browse open | Trigger shows expanded state; category/brand content or its fetch state |
| Search open | Search field focused; browse panel closed |
| Hover | Text/link underline or small accent change; control surface #242628; no layout movement |
| Focus | Visible 2 px accent outline with 3 px offset; never clipped by scrolling |
| Active route | `aria-current=page` on the matching destination, visible underline; do not mark every category current on any catalog route |
| Loading | Stable group headings, brief status text, nonanimated placeholders; All watches and utility links remain usable |
| Populated | Only verified eligible taxonomy links; source ordering preserved |
| One group empty | Omit that group's heading/list after all candidates checked; remaining group fills available width |
| Both groups empty | “No collections to browse yet.” Keep All watches, search, cart, Compare, and Track order |
| Long list | Bounded panel scroll plus Load more batches; no clipped names or unbounded request fan-out |
| Partial failure | Keep successful links; “Some browsing links couldn't load.” with Retry; never treat failures as empty |
| Complete failure | “Browsing links couldn't load.” Retry and All watches remain available |
| Cart open | Close browse/search before opening the existing modal; existing cart focus rules apply |
| Route change | Close panels; prevent a hidden trigger from receiving forced focus after navigation |

Browse and search are mutually exclusive. Opening either closes the other. Outside click closes the panel without stealing focus from the clicked target. A click inside, scrolling, or pointer movement must not accidentally close it. Use explicit click/keyboard activation rather than hover-only opening. No announcement banner or promotional copy.

## Keyboard, focus, and accessibility

- Header and named navigation landmarks; native links, buttons, list markup, headings, and a search form. Use disclosure semantics, not ARIA menu/menuitem roles for ordinary website links.
- Toggle buttons expose `aria-expanded` and `aria-controls`; icon-only controls have names such as Search watches, Open menu, Close menu, and Open cart.
- Enter/Space toggles browse. Keep focus on its trigger when opening; next Tab enters the panel links. DOM order must make this logical rather than jumping through unrelated page content first. Provide equivalent logical order for desktop and mobile.
- Search opening focuses its labeled input. Enter submits. Escape within an open panel closes it and restores focus to its visible opener. Close buttons do the same. Escape in a closed header has no custom behavior.
- Tab/Shift+Tab use natural order. No focus trap for the nonmodal panel. When focus leaves the whole header/panel area, close the panel without redirecting focus. Do not leave focus inside a hidden region.
- Crossing the breakpoint closes the open panel. If its focused element will disappear, move focus to the equivalent visible toggle. Otherwise leave focus alone. Cart modal behavior remains independent.
- Avoid duplicate exposed desktop/mobile links. Hidden variants must be removed from accessibility and tab order. Supply a skip-to-main link and account for sticky-header height when focusing anchor targets.
- Announce loading completion/failure with a polite status region. Retry and batch loading retain their initiating button's focus; if that button is removed after completion, move focus to the first newly added link or a focusable group status. Never repeatedly announce each fetched item.
- Use text with error/warning color, never color alone. No new semantic promises about stock or products.

## Motion and reduced motion

Use 120 ms color feedback; optional 180–220 ms panel opacity and at most 4 px vertical displacement. Content and focus become usable immediately. No animated height, navbar parallax, 3D, shimmer, or scroll-triggered hiding. With reduced motion, remove displacement/fades and switch states immediately. On mobile retain identical functionality and static geometry.

## Required assets

| Asset | Format / size | Source and exact destination |
| --- | --- | --- |
| Wordmark | Live Inter text; no image required | Confirmed name “Sevenco Store”; accessible home link |
| Inter | WOFF2, Latin subset, regular 400 and medium 500 (variable file acceptable) | Official [Inter project](https://rsms.me/inter/); verify and retain bundled license; `client/public/fonts/inter/` |
| Geist Mono | WOFF2, Latin subset, regular 400 | Official [Geist project](https://github.com/vercel/geist-font); verify bundled license; `client/public/fonts/geist-mono/`. Navbar has no price/spec content, so do not load it solely for this slice |
| Search, cart, chevron, menu, close icons | SVG, 24×24 viewBox, 20–24 px rendered inside 44 px targets | [Lucide](https://lucide.dev/), verify ISC license and retain attribution/license file; `client/public/icons/navbar/` |
| Labels and status copy | UTF-8 strings | Copy in this spec; implementation in header component, no image text |
| Taxonomy names | Existing API strings | No static asset folder or invented names |

Official font/icon sources are proposed free commercial-use sources; confirm the downloaded license before integration. No product photos, logos for other brands, 3D assets, paid stock, or generated images are needed. No slogan/headline is appropriate for this navigation-only slice.

## Acceptance and test plan

- Build passes after approved implementation. Preserve all routes and URL queries, comparison, tracking, and the current cart drawer.
- Inspect 320, 390, 768, 799, 800, 801, 1024, and 1440 CSS px plus short viewports, 200% zoom/text enlargement, long names, and reduced motion. No overlap, page horizontal overflow, clipped focus, or inaccessible utilities.
- Check closed/browse/search/cart transitions, keyboard forward/reverse order, Escape and close focus return, outside click, focus leaving header, route change, and breakpoint changes.
- Verify blank and nonblank search, Unicode/encoded query values, maximum length, and no autocomplete requests.
- Test inactive/empty taxonomy exclusion, an eligible but unavailable product, long lists/batching, one/both empty groups, partial and total errors, retry, and no more than four concurrent existence checks.
- Confirm primary, secondary, focus, control-border, hover, and error contrast on actual adjacent surfaces; `control-border` on #242628 needs separate verification if used as the only identifying boundary there.
- Compare admin before/after screenshots and computed font/color values to verify the new theme has not changed staff screens. Existing global admin tokens and shared primitives must not be silently restyled.
- Capture approved navbar desktop/mobile states and summarize evidence and limitations. Stop for review after this slice; do not proceed to the hero.

## Implementation evidence

- Navbar styles are isolated in `client/components/storefront-navbar.module.css`; global Tailwind tokens, body styling, admin components, and backend remain unchanged. Inter is self-hosted with its SIL OFL license; SVG icons are inline in the header with Lucide/Feather license notices retained in the planned icon folder. Geist Mono is not loaded for this slice.
- Existing public catalog endpoints are used directly with schema validation, timeouts, four concurrent existence checks maximum, and 12-candidate batches. No new endpoint or contract.
- `npm run lint` and `npm run build` passed. Build includes strict client TypeScript and shared/server compilation.
- `node scripts/navbar-e2e.mjs` passed with synthetic responses: 320/390/768/799/800/801/1024/1440 px, 400 px viewport height, keyboard open/Tab/Escape, search query encoding and empty search, cart focus return, breakpoint restoration for browse and search, batching, eligibility exclusion, retry, empty/error states, and reduced motion. Recorded concurrency peak: four. No browser page errors.
- Admin sign-in screenshot and computed styles retain the system sans font, `rgb(9, 10, 12)` background and `rgb(244, 243, 239)` text. This is a source-scoping and representative-screen check, not a full authenticated admin visual regression.
- Impeccable finish review found two issues (search breakpoint focus and missing loading headings); both were fixed and the reviewer returned ship. Physical devices, screen readers, live catalog integration, and a dedicated 200% text-zoom pass were not verified. No hero/footer redesign was performed.

## Redesign Phase 1 review
The approved redesign uses a centered text wordmark with menu, search and cart controls. The full-screen browse dialog keeps existing category and brand loading, search, cart and tracking routes. It adds modal focus containment, Escape and document scroll lock; navigation colors are scoped to the header. Browser screenshots and verification limitations are recorded in cook/ROUNDS.md. Awaiting phase review.
