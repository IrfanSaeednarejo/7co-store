# Rounds
## Round 1
- Focus: centered header and full-height menu, functional focus containment.
- Fix: explicit Tab wrapping after the first browser check exposed a focus escape.
- Captures: stills/r01 at 1440, 768, 375 and 320 CSS px; menu data is synthetic.
- Comparison: compare/r01; desktop reference screenshots were provided, so mobile comparison is an adaptation.
- Checks: browser keyboard, scroll lock, opening search and cart, overflow, and page errors at four widths passed.
- Critic scores: not measured; no independent critic was run. The 9/10 bar is not verified.
- Remaining: menu does not reproduce reference contact/social blocks because real Sevenco data was not provided. No live catalog or full checkout flow was tested. No desktop reference motion was supplied.

## Round 2
- Focus: menu hierarchy and reference comparison.
- Fix: increased category and brand heading size and used the menu ink color for the main link.
- Captures: stills/r01 and compare/r01 updated in place to the final round; initial images were overwritten.
- Browser checks repeated successfully at 1440, 768, 375 and 320 CSS px.
- Independent critic scores: not measured. The requested 9/10 bar remains unverified.

- Final checks: lint, typecheck, build, scoped diff check passed.
- A development hydration warning appeared during screenshot capture on the existing footer inputs. A subsequent load without screenshots did not reproduce that warning, but logged a 404 for /favicon.ico. Console cleanliness is not verified.
- Full database integration, checkout, and login regression were not run.

# Home hero slice
## Round 1
- Full-width hero and lower-centered copy; preserved catalog image, lead product facts/link and existing home sections.
- Seven-width isolated state checks passed; screenshots use a blank one-pixel synthetic fixture, not a real watch photograph.
- First review identified inadequate text contrast over a light image.
## Round 2
- Added a dark text backdrop and repeated the isolated seven-width checks, including empty, unavailable, error, broken-image, long-text and delayed data states.
- Axe: zero reported violations at 390px, with color contrast marked incomplete; manual verification against real imagery remains outstanding.
- Screenshots: cook/stills/home-r02; comparisons: cook/compare/home-r02.
- Scores for layout, typography, spacing, motion and responsiveness: not independently measured. The 9/10 bar is not verified.
- No hero video or dedicated Sevenco asset was supplied. No live catalog, checkout, or login regression was run.

## Round 3: supplied video
- Integrated the user-supplied 10-second, 1600 x 800 MP4 (3,839,382 bytes), with a poster extracted locally from its first frame.
- FFmpeg/FFprobe were unavailable; the original MP4 was copied without transcoding, so codec and embedded audio-stream details were not independently inspected. The browser plays it muted.
- Browser checks passed for playback, pause/resume, reduced-motion without video download, failure fallback, empty/error data, overflow and page errors.
- Visual review found a global hover rule overriding the video control.
## Round 4: visual correction
- Scoped the control hover style, refined the text backdrop and labeled the independently selected catalog watch.
- Playback, pause/resume, reduced-motion, broken video fallback, data states and four-width overflow checks passed again.
- Mobile hero axe: no reported violations; contrast and autoplay-audio checks incomplete. Chromium confirmed video.muted.
- Captures: cook/stills/home-r04; side-by-side comparisons: cook/compare/home-r04. Watch name and price in captures are synthetic.
- Scores: no independent critic scores; 9/10 bar remains unverified. The user-supplied video visibly contains Cartier branding.

# Home selected-watches slice
## Round 1
- Built centered heading and horizontal product row from existing featured catalog data, preserving price, availability and links.
- Browser checks passed at 1440, 768, 375 and 320 px for controls, keyboard scrolling, links, availability, error/empty/single/missing-image/long-name states and overflow.
- Axe at 375 px found no violations but marked an ARIA grouping and color contrast as needing review. First captures also showed focus and scrolling from the test.
## Round 2
- Added the controls' group role and revised the screenshot capture to show the row at rest.
- Repeated browser checks passed; axe reported zero violations, with color contrast incomplete.
- Captures: cook/stills/selected-r02; comparisons: cook/compare/selected-r02. Names and prices are synthetic; card imagery is a repeated frame from the user's hero video, used only by the isolated test fixture.
- Independent scores for layout, typography, spacing, motion and responsiveness were not measured; the 9/10 bar is unverified. No live catalog, physical-device or screen-reader review was run.
- Final lint, typecheck, production build and git diff --check passed. Database integration suites were not run: no isolated MongoDB executable was configured or found on PATH.

# Home category section
## Round 1
- Added a centered introduction and text-led category links with dividers and scoped colors. Existing loading, empty and retryable error behavior remains.
- Browser tests passed at 1440, 768, 375 and 320 px for links, keyboard focus, reduced motion, retry, long names, empty/error states and overflow.
- Mobile axe: zero reported violations and zero incomplete checks. Visual review found an awkward blank area in incomplete rows.
## Round 2
- Adjusted responsive wrapping so links fill incomplete rows; repeated the browser and axe checks successfully.
- Captures: cook/stills/categories-r02; comparisons: cook/compare/categories-r02. Category names in screenshots are synthetic fixtures.
- User-approved text-led treatment omits the reference's collection images because no category imagery is available.
- Independent scores for layout, typography, spacing, motion and responsiveness were not measured; the requested 9/10 bar is unverified. No live catalog, physical-device or screen-reader review was run.
- Final lint, production build, sequential typecheck and git diff --check passed. An initial concurrent typecheck failed while Next.js regenerated its types; it passed after the build. Database integration suites were not run because isolated MongoDB is unavailable.

# Selected-watches reference refresh
## Round 1
- Enlarged portrait card frames and added a visible View watch action inside each existing product link.
- Isolated tests passed for next/previous, keyboard scrolling, links, availability, data states, reduced motion and overflow. Captures showed excessive letterboxing and a sticky-header capture artifact.
## Round 2
- Tried filling portrait frames and corrected the capture setup. Visual review showed that landscape watch photos were cropped too aggressively.
## Round 3
- Kept landscape photos fully visible while allowing portrait photos to fill the frame. Repeated isolated browser tests passed at 1440, 768, 375 and 320 px.
- Mobile axe: zero reported violations; color contrast incomplete. Captures use user-supplied watch photos and synthetic names and prices.
- Captures: cook/stills/selected-refresh-r03; comparisons: cook/compare/selected-refresh-r03.
- Actual product imagery, live catalog, screen-reader and physical touch testing remain unverified.

- Independent still critique of round 3: layout 6/10, typography 5/10, spacing 5/10, responsiveness 7/10; motion not observable.
## Round 4
- Reduced the heading size and aligned desktop arrow controls with it. Repeated browser checks passed.
- Independent still critique: layout 8/10, typography 7/10, spacing 7/10, responsiveness 8/10; motion not observable. Critic noted landscape letterboxing and mobile whitespace.
## Round 5
- Refined heading and action typography and reduced mobile whitespace; landscape image containment remains intentional to avoid cropping watches.
- Browser checks passed at 1440, 768, 375 and 320 px, including next/previous, keyboard scrolling, availability, links, empty/error/missing-image states, reduced motion and image framing. Mobile axe: zero violations, color contrast incomplete.
- Captures: cook/stills/selected-refresh-r05; comparisons: cook/compare/selected-refresh-r05. User watch photos were used only as isolated fixtures with synthetic names and prices.
- Two independent critics were used. Round 5 was not independently scored; the requested 9/10 bar is not verified within the five-round cap. Live catalog, screen-reader, physical touch and production performance were not tested.
- Final production build, lint, sequential typecheck and git diff --check passed. Database integration suites were not run; isolated MongoDB was unavailable.

# Home story section
## Round 1
- Replaced the existing editorial block with the supplied photo, approved original copy and the existing catalog destination.
- Isolated tests passed at 1440, 768, 375 and 320 px for lazy-loaded image, alternative text, keyboard focus, reduced motion, dark theme, broken-image behavior, overflow and page errors. Mobile axe: zero violations and zero incomplete checks.
- Independent still critique: layout 8.5/10, typography 8/10, spacing 8.5/10, responsiveness 8.5/10; motion not observable. The critic identified image sharpness as the main weakness.
## Round 2
- Increased the optimized source to 2400 x 1350 and corrected responsive sizes for the square crop. Browser tests confirm the requested image width covers the crop at the tested sizes.
- Repeated image, link, focus, reduced-motion, dark-theme, failed-image and overflow checks passed at four widths; mobile axe reported zero violations and zero incomplete checks.
- Captures: cook/stills/story-r02; comparisons: cook/compare/story-r02. The people in the supplied photo are not identified in the copy.

- Independent still critique: layout 8.5/10, typography 8/10, spacing 8.5/10, responsiveness 9/10; motion not observable. The critic confirmed image sharpness and identified typography and spacing differences.
## Round 3
- Adjusted heading scale, case and tracking, narrowed the copy column, and widened the desktop gap while preserving the approved copy.
- Repeated image, responsive sizing, lazy-loading, link, focus, reduced-motion, dark-theme, failed-image and overflow checks passed at 1440, 768, 375 and 320 px. Mobile axe: zero violations and zero incomplete checks.
- Captures: cook/stills/story-r03; comparisons: cook/compare/story-r03. The reference uses longer copy, while Sevenco's shorter approved copy remains unchanged.
- Two independent critics were used. Round 3 was not independently scored; the requested 9/10 bar is not verified. Live catalog, screen-reader, physical touch and production performance were not tested.
- Final production build, lint, sequential typecheck and git diff --check passed. Database integration suites were not run because isolated MongoDB is unavailable.
- Owner approved the story section for the slice gate.

# Fictional sample-review prototype
## Round 1
- Added a static, explicitly fictional watch-photo carousel after the story. Hover reveals the sample on pointer devices; activation works with keyboard or touch. Images come from the supplied photo fixtures; no ratings or review API were added.
- The first capture revealed a global button rule masking the photographs and reducing contrast. Scoped overrides corrected it; a follow-up increased the desktop card width so arrow navigation has content to scroll, and added dark text backplates.
- Production build, lint, typecheck and git diff --check passed. Isolated browser checks passed at 1440, 768, 375 and 320 px for labels, photo loading, hover, keyboard activation, arrows, focus, reduced motion and overflow. Mobile axe reported zero violations, with color contrast and label-content-name-mismatch incomplete.
- Captures: cook/stills/sample-reviews-r01. Visual review found the row and labels legible at desktop and mobile; the partially visible next card indicates overflow. No independent score or motion timing was measured; the 9/10 bar is unverified. Physical touch, screen reader, live catalog, production performance and full database integration were not tested.
- Owner approved the implemented slice.
