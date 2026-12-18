# Operating manual

## Product and stack
- This is a two-app monorepo: `client/` uses Next.js App Router, TypeScript, and Tailwind; `server/` uses Node.js, Express, TypeScript, and MongoDB/Mongoose.
- Keep TypeScript strict. Keep customer checkout anonymous and save order requests for manual processing.
- Do not build online payments, customer accounts, reviews, or wishlists. Record future ideas in `DECISIONS.md` under **Deferred**.

## Workflow
- Read this file, `PERMISSIONS.md`, and the relevant page spec before making changes.
- Work in the phase order and stop at each approval gate in the project brief. Do not start app code until Gate 1 is approved.
- Keep changes small. Update `docs/PROGRESS.md` as work advances. Do not commit until the user has approved the corresponding gate/slice.
- Never invent requirements. Record confirmed decisions in `DECISIONS.md`; ask when an ambiguity affects scope or behavior.
- Never hardcode secrets. Use `.env.example` for variable names and safe placeholders.

## Quality bar
- Use semantic HTML, keyboard support, visible focus, and WCAG AA contrast. Respect `prefers-reduced-motion` for every nonessential animation.
- Validate untrusted input at API boundaries, return consistent errors, and avoid exposing internal details.
- For a feature slice, follow `docs/TESTING.md` and its page spec. Report checks and limitations accurately.

## Page spec template
Each `docs/pages/<name>.md` must cover: purpose; route; user stories; data; API calls; component tree; loading, empty, error, and success states; responsive behavior; interactions and motion tokens including reduced-motion fallback; accessibility; SEO/metadata; acceptance criteria; and test plan.
