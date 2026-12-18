# Testing strategy and definition of done

## Test layers
- **Schema/unit:** shared Zod schemas, money formatting, filtering/query parsing, order-status transitions, and domain helpers.
- **Server integration:** Express routes against an isolated test database; verify validation, authorization, search/pagination, server-calculated order totals, immutable snapshots, Cloudinary-signature limits, and safe errors.
- **Client component:** accessible forms, cart state, filter state, dialogs, image management, and failure/empty/loading states.
- **End to end:** Playwright coverage for browse → detail → cart → order request → confirmation, plus admin login → order review/status change and product create/edit/image upload.
- **Visual/responsive:** capture and review desktop (1440 px) and mobile (390 px) screenshots for each completed slice; cover reduced-motion mode and long text/empty/error cases.
- **Accessibility:** keyboard-only flows, focus order/return, labels and errors, landmarks/headings, status announcements, AA contrast, target sizes, and reduced motion.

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
