# Testing strategy draft

## Planned coverage
- Unit tests for shared validation, formatting, and domain rules.
- API tests for validation, catalog queries, order-request creation/status changes, and authorization.
- Client component tests for key form and cart behavior.
- Playwright end-to-end checks for catalog-to-order-request and admin order handling at desktop and mobile widths.
- Accessibility checks for keyboard use, focus, labels, reduced motion, and contrast.

## Definition of done
- The slice meets its page spec and acceptance criteria.
- Relevant lint, typecheck, unit/API, and end-to-end checks pass, or any environment limitation is reported.
- Responsive behavior and accessibility are reviewed; screenshots/evidence are captured as required by the project brief.
- `docs/PROGRESS.md` is current and the slice stops at its approval gate.
