# Staff sign-in setup

## Configure the apps

Set `MONGODB_URI` and a unique `ADMIN_SESSION_SECRET` in `server/.env` or the server environment. Use a random secret of at least 32 characters, and keep it out of the workspace history. Changing the secret invalidates existing sessions.

Set `CLIENT_ORIGIN` in `server/.env` and `ADMIN_APP_ORIGIN` in `client/.env.local` to the same storefront origin. For local review that can be `http://localhost:3000`. Use the same hostname in the browser. Set `NEXT_PUBLIC_API_BASE_URL` to the API origin and `/api/v1`. Staff sign-in uses HTTPS outside loopback development.

The defaults are a 30-minute idle timeout and an eight-hour absolute timeout. Change `ADMIN_IDLE_MINUTES` and `ADMIN_SESSION_HOURS` in server configuration if staff need different limits. A verified staff request renews the idle deadline up to the absolute deadline.

## Create a staff account

Run the command below from the workspace root after installing dependencies and building the shared workspace. It prompts for staff email, display name, and a password entered twice with terminal echo suppressed. Provisioning requires direct access to the configured database.

```powershell
npm run build --workspace=@sevenco/shared
npm run admin:create --workspace=@sevenco/server
```

Use a unique password of at least 15 characters. The command creates an admin account and refuses to overwrite an existing email. Start the client and API, then open `/admin/login`.

## Deployment notes

The admin API requires a server-side access check on every protected request. Place future protected endpoints after the existing `requireAdmin` middleware. Protected admin pages should also check the session before loading data. The role currently supported is `admin`.

The login limiter allows eight attempts per normalized address per 15-minute window and caps requests per connection IP. The address counter is stored in MongoDB. The IP limiter is local to an API process and sees the relay address behind a proxy. Configure perimeter limits and trusted client-IP handling for the chosen production topology.
