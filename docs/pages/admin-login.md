# Admin Login

## Purpose and route
Authenticate store staff before admin access. Route: `/admin/login`.

## User stories
- Staff sign in with their provisioned email and password.
- Errors explain failure without revealing whether an email exists.

## Data and API
`POST /api/v1/admin/auth/login`; response sets a secure session cookie. Existing session check: `GET /api/v1/admin/auth/session`. No self-service registration or customer account flows.

## Component tree
`AdminLoginLayout → BrandMark → LoginHeading → LoginForm (email, password, submit) → GenericErrorMessage`.

## States
- Loading: submit disabled while session check runs.
- Empty: blank form with validation prompts.
- Error: generic credentials error, throttling message, or service retry; never expose account existence.
- Success: redirect to intended admin route or `/admin`.

## Responsive behavior
Compact centered form with full-width controls on phones; restrained two-column brand panel only on wide screens.

## Interactions and motion
Password visibility toggle has an accessible pressed label; Enter submits; failed sign-in keeps email and clears password. Use `fast` 120 ms control states; reduced motion removes decorative transitions.

## Accessibility and SEO
Labels, autocomplete `username`/`current-password`, password-manager support, live error region, visible focus. Set `noindex`; never cache the form or session response publicly.

## Acceptance criteria
- Admin routes require a valid session; invalid credentials are generic and rate-limited.
- Logout/session expiry returns staff to login without displaying protected data.

## Test plan
Test valid/invalid credentials, throttling, return URL, cookie/session behavior, keyboard/password manager use, session expiry, and noindex/cache headers.
