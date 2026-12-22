import { adminApiPath, adminCookies } from "../../../../../lib/admin-session";
import { objectIdSchema } from "@sevenco/shared";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message, requestId: crypto.randomUUID() } }, { status, headers });
export async function POST(request: Request, context: { params: Promise<{ parts: string[] }> }) { return relay(request, context); }
export async function PATCH(request: Request, context: { params: Promise<{ parts: string[] }> }) { return relay(request, context); }
async function relay(request: Request, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const valid = parts.length === 3 && (
    (request.method === "POST" && parts[0] === "orders" && objectIdSchema.safeParse(parts[1]).success && parts[2] === "shipment") ||
    (parts[0] === "shipments" && objectIdSchema.safeParse(parts[1]).success &&
      ((request.method === "PATCH" && parts[2] === "status") || (request.method === "POST" && parts[2] === "returns")))
  );
  if (!valid) return fail(404, "NOT_FOUND", "This route is unavailable.");
  const origin = process.env.ADMIN_APP_ORIGIN || new URL(request.url).origin;
  if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") return fail(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return fail(415, "INVALID_CONTENT_TYPE", "Send JSON.");
  const cookie = adminCookies(request.headers.get("cookie") ?? "");
  if (!cookie) return fail(401, "ADMIN_SIGN_IN_REQUIRED", "Sign in to continue.");
  const csrf = request.headers.get("x-csrf-token");
  if (!csrf || !/^[A-Za-z0-9_-]{43}$/.test(csrf)) return fail(403, "ADMIN_CSRF_REJECTED", "This request was blocked.");
  let body: string;
  try {
    body = await request.text();
    if (body.length > 32768) return fail(413, "UPDATE_TOO_LARGE", "Shipment update is too large.");
    JSON.parse(body);
  } catch { return fail(400, "INVALID_JSON", "Enter shipment details."); }
  try {
    const response = await fetch(adminApiPath(parts.join("/")), {
      method: request.method, headers: { Cookie: cookie, Origin: origin, "X-CSRF-Token": csrf, "Content-Type": "application/json" },
      body, cache: "no-store", signal: AbortSignal.timeout(20000),
    });
    return Response.json(await response.json(), { status: response.status, headers });
  } catch { return fail(503, "SHIPMENT_UNAVAILABLE", "Shipment update could not be confirmed. Retry with the same details."); }
}
