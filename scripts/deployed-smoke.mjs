import assert from "node:assert/strict";

function httpsOrigin(value) {
  const url = new URL(value);
  assert.equal(url.protocol, "https:", "Use an HTTPS origin.");
  assert(
    !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash,
    "Pass an origin with no credentials or path.",
  );
  return url.origin;
}

const [storefrontArg, apiArg] = process.argv.slice(2);
if (!storefrontArg || !apiArg) {
  console.error("Usage: node scripts/deployed-smoke.mjs <storefront-origin> <api-origin>");
  process.exit(2);
}
const storefront = httpsOrigin(storefrontArg);
const api = httpsOrigin(apiArg) + "/api/v1";

function get(url) {
  return fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20000) });
}

const readiness = await get(api + "/health/ready");
assert.equal(readiness.status, 200, "API readiness must return HTTP 200.");
assert.equal((await readiness.json()).data?.status, "ready");
const products = await get(api + "/products?pageSize=1");
assert.equal(products.status, 200);
assert(Array.isArray((await products.json()).data));
console.log("API readiness and public catalog passed.");

for (const route of ["/", "/catalog", "/checkout", "/admin/login"]) {
  const response = await get(storefront + route);
  assert.equal(response.status, 200, `${route} should load.`);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/);
  const html = await response.text();
  assert.match(html, /Sevenco Store/i);
  if (route === "/admin/login") assert.match(html, /noindex/i);
}
const protectedPage = await get(storefront + "/admin/orders");
assert([302, 303, 307, 308].includes(protectedPage.status));
const signIn = new URL(protectedPage.headers.get("location"), storefront);
assert.equal(signIn.origin, storefront);
assert.equal(signIn.pathname, "/admin/login");
const session = await get(storefront + "/api/admin/auth/session");
assert.equal(session.status, 401);
assert.match(session.headers.get("cache-control") ?? "", /no-store/);
console.log("Storefront, checkout shell and signed-out admin protection passed.");
