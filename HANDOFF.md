# Handoff

> Generated: 2026-12-24 11:51 UTC  
> Project: C:\Users\7cost\Downloads\7co  
> Session summary: A phased luxury-watch storefront redesign is underway; the home story slice has just been approved.

## Goal

Continue redesigning the existing working Sevenco watch storefront, one approved slice at a time. Preserve existing behavior, URLs and the anonymous manual-order workflow. Use the supplied screenshots and video as the source for layout and interaction, adapt them to the shared Sevenco design, and use only user-supplied or existing product media. Do not copy reference brands, text, icons, fonts or photographs into the storefront.

## Current state

- Branch: `redesign/phase-1-navbar`. Always inspect `git status --short --branch` and recent history first: commits have appeared externally during prior work. Never overwrite other people's work or force-push.
- Phase 0 audit and build check completed. The approved navbar, home hero, selected-watches carousel, category links and story block are implemented. Latest known approval-record commit: `dd55ae3`. Story implementation was already committed as `a9dc756`; other recent commits may have appeared afterward.
- The user approved the story section and asked to continue in a fresh session. **Next: audit and propose the home sample-reviews slice, then WAIT for explicit approval of that plan before changing app code.** The story approval is not approval to implement reviews.
- The homepage is `client/app/(home)/page.tsx`; shared home styles are `client/app/home.module.css`. The homepage order is hero, selected watches, category links, story; a review prototype is the next requested home slice.
- The user specifically requested dummy review names and text, using their watch photos, with hover animation matching the video. Examples must be conspicuously labeled as sample/fictional reviews, not represented as real customers or verified purchases. Do not fabricate ratings. Real customer reviews, login, submission, and video uploads are FUTURE work requiring a separate scope and backend approval. The new explicit request for a labeled static prototype supersedes the old general no-reviews deferral only for that requested prototype. See `DECISIONS.md` > Deferred. No API or schema changes are authorized.
- Original brief: do not invent specs, prices, stock, warranty, ratings, awards, actual reviews or history. Original user specifically allowed fictional story copy and dummy examples later; the approved story copy expresses a general point of view, not invented factual company history.
- Last story checks: production build, lint, typecheck, git diff --check and isolated browser tests passed; 375px axe reported zero violations and no incomplete checks. Actual catalog, screen-reader, physical touch and production performance were not tested; MongoDB integration was not run because no isolated executable was configured or found. Story's last independently scored pass: layout 8.5/10, typography 8/10, spacing 8.5/10, responsiveness 9/10; final follow-up unscored, motion not measured. Do not claim the 9/10 bar has been met.
- The footer already has a scoped dark/green palette and a disabled newsletter, but uses explicitly labeled example contact data and placeholder social/legal labels. Phase 5 remains outstanding; obtain real information. Never fake a successful subscription.

## User's working rules and gates

- Read `AGENTS.md`, `PERMISSIONS.md`, `docs/TESTING.md`, and the relevant `docs/pages/*.md` before edits. The later explicit user request for a labeled sample-review prototype overrides the earlier broad deferred-reviews instruction only within its scope.
- For every phase/slice: audit existing routes, fields, queries, tokens and media; inventory reference screenshots; present a table mapping reference to existing data/component/gaps, plus short plan and exact files; **wait for user approval**; build, capture at 1440/768/375, compare and critique, fix, run lint/typecheck/tests/build, report and stop. Work home section by section.
- Use `$cook` each phase; also apply project `impeccable` and relevant accessibility/Next.js skills. The specifically requested `frontend-design` skill was not found. Five rounds or 90 minutes maximum per phase, at most two critic subagents, no minimum time, no final video render. Log to `cook/ROUNDS.md`. Aim for 9/10 layout, typography, spacing, motion and responsiveness; report honestly when not met or unmeasured.
- Do not change APIs, DB schema, auth, cart, checkout, payment or order logic without separate approval. No new dependency without explaining why. Do not install optional skills without permission. No deploy/push/publish/spend. Keep secrets and .env values out of output and Git.
- Responsive from 320px; keyboard access, visible focus, WCAG AA, 44px touch targets, reduced motion, proper alt, next/image sizes and lazy loading. Hero image only gets priority. Targets: LCP <2.5s, CLS <0.1, INP <200ms; do not claim unmeasured numbers.
- Commit each approved slice; do not commit an unapproved slice. User configured repository Git author. Do not commit this scratch HANDOFF.md or reference screenshots. Git executable found at `C:\Users\7cost\AppData\Local\Programs\Git\cmd\git.exe`; the runtime account differs from checkout owner, so a one-command `git -c safe.directory=C:/Users/7cost/Downloads/7co ...` avoided global Git config. Respect existing changes.

## References and media

`refs/` was created locally for this handoff and is **untracked/reference-only**. Preserve it; do not ship or commit third-party reference media. These copies prevent temporary clipboard paths from disappearing:

- `refs/navbar/01-closed.png`: user-selected closed header (centered identity, menu left, utility icons right).
- `refs/navbar/02-open.png`: full-height menu opened by the menu icon.
- `refs/home/01-hero.png`: hero composition; `02-collections.png`: selected collections layout.
- `refs/home/03-selected-watches.png`: new bestsellers-style carousel reference; use existing `Selected watches` name until verified sales ranking exists.
- `refs/home/04-story.png`: story layout reference.
- `refs/collection/01-header.png`, `02-grid.png`: collection references.
- `refs/product/01-detail.png`, `02-specifications.png`, `03-services.png`, `04-service-strip.png`: supplied product detail references. They show Cartier; the user explicitly wants a blend across references and consistent Sevenco UI. Full end-to-end page coverage is not yet supplied: ask for missing screenshots instead of inventing unseen sections.
- `refs/footer/01-reference.png`: supplied footer screenshot, but the explicit footer brief (three bands, ~970px, ALWAYS scoped dark/green and color-scheme: dark) controls.
- `refs/deferred/01-account-wishlist.png`: reference only; do not build account/wishlist from it.
- `refs/story/sevenco-supplied-original.png`: original user-supplied 2880x1620 story image. Production optimized image: `client/public/media/sevenco-story.webp` (2400x1350, ~728 KB). The approved copy does not identify the people as Sevenco staff/founders.
- `C:\Users\7cost\Downloads\7co_Images\Seven-Co Hero Video.mp4`: supplied hero source; current app asset `client/public/media/sevenco-hero.mp4` (~3.8 MB, 10 sec, 1600x800) and poster `sevenco-hero-poster.jpg`. Visible Cartier branding is present in the supplied video. It plays muted/inline/loop with pause control and a reduced-motion poster fallback. FFmpeg/FFprobe were unavailable; source was not transcoded and embedded streams were not independently inspected.
- `C:\Users\7cost\Downloads\7co_Images\review video.mp4`: review interaction reference, 12.5 sec. Inspect **frames only**, user asked to ignore the voice. Observed: horizontal row with arrow controls; a hovered/active card widens and reveals a quote over its image, while name remains visible. Use keyboard focus/tap equivalents and reduced-motion fallback; avoid using the reference's text/images.
- The same `7co_Images` folder contains numerous supplied HEIC watch photos. Sharp could read metadata but HEVC decode failed; Windows WPF PresentationCore BitmapDecoder successfully decoded them. Existing preview contact sheet `cook/story-photo-contact.png`, test images `cook/stills/selected-fixtures/`. Preserve personal/user files and use only authorized images.

## Important files

| Path | Purpose |
| --- | --- |
| `client/components/storefront-header.tsx`, `storefront-navbar.module.css` | Centered navbar; modal browse drawer, search and cart; preserves existing navigation. |
| `client/app/hero-video.tsx`, `client/public/media/` | User-supplied hero and poster, playback/reduced-motion handling, approved story image. |
| `client/app/selected-watches.tsx`, `client/components/ui/product-card.tsx` | Responsive selected-watch carousel; product action stays inside its link. |
| `client/app/(home)/page.tsx`, `client/app/home.module.css` | Home section content and scoped styles. |
| `shared/src/catalog.ts`, `server/src/routes/catalog.routes.ts` | Existing data supports featured, newest and price sorts; no verified bestseller or customer-review field/API. |
| `docs/pages/home.md`, `docs/PROGRESS.md`, `DECISIONS.md` | Specs, progress, confirmed/deferred decisions. |
| `cook/ROUNDS.md`, `cook/stills/` | Chronological critiques, checks and captures. `cook/BRIEF.md` and `SHOTS.md` currently describe the old navbar run, not the next review slice. |
| `docs/HANDOFF.md` | Older historical handoff contains an obsolete deployment prompt. Do not follow it as the current task; this file supersedes it for the redesign. |

## What was tried / gotchas

- Git initially failed with dubious ownership and author identity unknown. The user supplied the author; local config was set. Use the per-command safe.directory setting above, recheck status; do not globally alter configuration.
- Running `npm run typecheck` concurrently with `next build` once failed with missing `.next/types/*.ts` while Next regenerated files. Run build first, then typecheck.
- The first carousel used `object-fit: cover` on all photos and cut off landscape watches. Current code contains landscape images and lets portrait images fill their frames. Real product photos vary; do not invent images or hide missing states.
- Story image initially looked soft: square `object-fit: cover` needs more decoded source width than the visible box. The 2400px optimized source plus `sizes` accounts for the crop; `cook/story-review-r03.mjs` verifies widths at tested viewports.
- Some browser captures had a sticky header/focus ring from the test interaction; final scripts return scroll/focus to rest before capture. Synthetic names/prices shown in captures are test data, not real shop data.
- A dev hydration warning appeared on pre-existing footer inputs during screenshot capture but did not recur on a normal follow-up load; `/favicon.ico` returned 404. Console cleanliness remains unverified.
- `cook/compare/` may contain third-party reference screenshots. Do not copy/commit those into the product. `refs/` and this handoff are intentionally untracked.

## Ordered next steps

1. In the new session, inspect Git status and this file, then read current rules, `docs/pages/home.md`, `DECISIONS.md`, `cook/ROUNDS.md` and the relevant $cook/impeccable instructions.
2. Inspect review video frames only if needed. Inventory the requested sample-review section: screenshot/video interaction, user watch photos, no existing review API, no genuine testimonial data. Show a reference/data/component/gaps table and concrete file plan for a **visibly labeled static sample**. Preserve the approved home sections. Ask the user for approval of this review-slice plan and stop at that gate.
3. After approval, implement/test that slice only, respecting hover + keyboard focus/tap and reduced motion, no accounts/uploads/backend changes. Capture, critique and report under the phase limits. Commit only after the user approves the result.
4. Then proceed through remaining original brief phases in order: product detail, collection, footer and remaining existing pages, with a separate audit/plan/approval per phase or page. For product screenshots, ask for missing end-to-end reference sections. Customer account/login pages do not currently exist and must not be invented; existing staff admin login remains.
5. Ask for verified Sevenco contact/social/legal/policy data and any real customer reviews when relevant; do not publish placeholders as genuine facts. No deployment has been authorized.

## Memory pointers

Memory search at handoff reported its search model still indexing (0/92 records) and returned no useful observation IDs. Search terms worth retrying: `Sevenco redesign story reviews home approval` and `Sevenco navbar carousel hero design reference`. Do not rely on automatic memory injection; read this file and repository state.

