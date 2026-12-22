# Sevenco Store deployment

**Phase 4 rollout gate:** The new inventory foundation is local implementation only. Do not deploy it to a shopper-facing environment until Phase 6 transactional reservations and regression verification are complete. Before rollout, back up the database, enumerate legacy products and active orders, have staff count each SKU, and confirm opening balances through the protected admin workflow. Do not infer stock or create holds from historical orders. Set `INVENTORY_LOW_STOCK_THRESHOLD` to the approved alert threshold (default 3). Reconcile in a verification environment first; keep a rollback plan for the app revision and stock records. No production migration or reconciliation occurred in Phase 4.

The Vercel project serves the Next.js storefront and the browser-facing admin and order relay routes. The Railway service runs Express. MongoDB Atlas stores the catalog, order requests and staff sessions. Cloudinary stores catalog photos.

## Configure the deployment

1. Connect the same approved Git revision to Vercel and Railway. In Vercel select `client` as the Root Directory, enable access to files outside that directory, and use the Next.js preset. The build compiles the shared workspace first. Use Node.js 24 on both hosts.
2. Reserve the production storefront and API hostnames. Set Vercel `ADMIN_APP_ORIGIN` and Railway `CLIENT_ORIGIN` to the exact same HTTPS storefront origin, with no trailing slash. Set Vercel `NEXT_PUBLIC_API_BASE_URL` to the HTTPS API origin followed by `/api/v1`.
3. Create or select the Atlas database, allowlist the Railway service's outbound IPs, and scope the app database user's access to the Sevenco database. Set the Atlas connection string in Railway's secret environment as `MONGODB_URI`. The app uses transactions for catalog edits, so use a transaction-capable Atlas cluster.
4. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in Railway. The signing key must allow uploads and resource verification. Set `ADMIN_SESSION_SECRET` to a newly generated random secret in Railway. Enter secrets in provider settings.
5. Deploy the API and confirm `/api/v1/health/ready` reports a connected database. Deploy the storefront with the confirmed API URL. Create a review staff account using [the provisioning command](ADMIN_SETUP.md) against the intended verification database.

In Railway, import the repository using the root directory / and the supplied Dockerfile. Generate a public HTTPS domain, set the healthcheck path to /api/v1/health/ready, and use the trial or an authorized plan. The API's connection-IP limiter sees the relay address for Vercel calls, so review edge and API limits with the final traffic topology. Each preview environment needs its own matching storefront/API origin pair for protected writes.

## Verify the deployed flows

Use a dedicated verification database and Cloudinary test environment. Run `node scripts/deployed-smoke.mjs <storefront-origin> <api-origin>` for the read-only checks. Next sign in as a review staff member, create an active brand and category, upload a test image, then publish one clearly named synthetic watch. Confirm the watch appears in the storefront and the image loads from Cloudinary. Submit an anonymous order for the test watch. Check that the receipt omits personal details and that an identical retry returns the original reference. In admin, open the order, record a note, advance its status, then archive the test watch and confirm that its public route disappears. Sign out and verify protected pages and session reads reject access. Record the URLs, revision, and results.

Provider references: [Vercel monorepos](https://vercel.com/docs/monorepos) · [Railway monorepos](https://docs.railway.com/deployments/monorepo) · [Atlas network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) · [Cloudinary upload signing](https://cloudinary.com/documentation/authentication_signatures).
