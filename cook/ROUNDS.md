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
