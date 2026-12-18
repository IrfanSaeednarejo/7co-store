# Architecture draft

## Structure
- `client/`: Next.js App Router storefront and admin UI.
- `server/`: Express API, Mongoose models, and database access.
- Proposed `shared/`: Zod schemas and inferred API types; confirm at Gate 1 in `DECISIONS.md`.
- `docs/`: product, design, API, data, page, and testing specifications.

## Request flow
Browser UI calls the Express API over JSON. The server validates input, applies authorization and rate limits where appropriate, performs Mongoose operations, and returns a consistent response envelope. Checkout creates an order request without payment processing; staff handle it in the admin workflow.

## Environment variables (planned)
- Client: public API base URL only; no secrets.
- Server: `PORT`, `MONGODB_URI`, allowed client origin, admin session secret/configuration, and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Exact validation rules are to be finalized before implementation.
- Keep real values in local environment files; commit `.env.example` with placeholders only.

## Error handling and security baseline
Validate all request data at the server boundary. Use centralized error mapping, safe client-facing messages, structured server logs, security headers, restrictive CORS, and rate limits. Hash admin credentials; do not log secrets or sensitive customer data. Product images are stored in Cloudinary; issue signed upload parameters only to authenticated admins. Refine the threat model and auth/session design before implementation.
