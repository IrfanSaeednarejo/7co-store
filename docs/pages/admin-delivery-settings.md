# Admin delivery settings

## Purpose and route
Authorized staff configure the one order-level Pakistan delivery charge at `/admin/settings/delivery`. The page is private and excluded from search indexing.

## User stories
- As staff, I can initialize the approved PKR 250 default when no policy exists, with an audit reason.
- As staff, I can view the current fee, area, tax treatment and update date, then save a revised fee including zero.
- As staff, I see a sample total and actionable validation or retry feedback.

## Data and API calls
`GET /api/v1/admin/delivery-policy` supplies the current singleton policy or `null`. Mutations go through the protected Next relay to `POST /api/v1/admin/delivery-policy/initialize` or `PATCH /api/v1/admin/delivery-policy`. Both carry a UUID mutation ID, reason, staff session, CSRF token and Origin; updates also carry the expected revision and integer fee paisa. The page uses shared Zod response contracts. The browser converts a PKR decimal input to exact paisa and the server validates it again.

## Component tree
`DeliverySettingsPage` → `AdminWorkspace` → `DeliverySettings` → policy details, fee form, example total and feedback panel.

## States
Loading occurs during the server read and save. An unavailable read shows a retry control. Missing policy shows an initialization action and blocks public checkout. Validation and stale revision errors are announced without replacing the form values. Successful saves show the new fee and confirmation. There is no meaningful empty collection beyond the uninitialized singleton.

## Responsive behavior
Details use one column on narrow screens and two columns when space permits. Form controls have a minimum 44 px target and do not rely on horizontal scrolling.

## Interactions and motion
Staff enter a fee in PKR and a required reason, review the sample total and save. Duplicate clicks are blocked while pending. An uncertain response retries with the same mutation ID. The page adds no nonessential animation; existing focus and hover styles respect reduced motion.

## Accessibility
Semantic heading, labelled inputs, native form submission, keyboard operation, visible focus, live success and error text, and readable contrast are required. Errors retain entered data.

## SEO and metadata
`title: Delivery settings`; `robots: noindex` and admin authentication.

## Acceptance criteria and test plan
Protected initialization yields 25,000 paisa once; updates require a matching revision, valid fee and reason, and create an atomic audit record. Zero is valid. An unauthenticated or CSRF-invalid mutation changes nothing. Concurrent updates commit at most one for a revision. Test these with a synthetic replica set and verify the settings page in desktop/mobile browser runs.
