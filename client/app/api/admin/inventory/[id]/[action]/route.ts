import { ApiErrorSchema, InventoryActionResponseSchema, objectIdSchema } from "@sevenco/shared";
import { adminApiPath, adminCookies } from "../../../../../../lib/admin-session";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
function failure(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, requestId: crypto.randomUUID() } },
    { status, headers },
  );
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; action: string }> },
) {
  const { id, action } = await params;
  if (!objectIdSchema.safeParse(id).success || !["opening", "adjustments"].includes(action))
    return failure(404, "NOT_FOUND", "This route is unavailable.");
  const origin = process.env.ADMIN_APP_ORIGIN || new URL(request.url).origin;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return failure(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  )
    return failure(415, "INVALID_CONTENT_TYPE", "Send the inventory update as JSON.");
  const cookie = adminCookies(request.headers.get("cookie") ?? "");
  const csrf = request.headers.get("x-csrf-token");
  if (!cookie) return failure(401, "ADMIN_SIGN_IN_REQUIRED", "Sign in to continue.");
  if (!csrf || !/^[A-Za-z0-9_-]{43}$/.test(csrf))
    return failure(403, "ADMIN_CSRF_REJECTED", "This request was blocked.");
  let body: string;
  try {
    body = await request.text();
    if (body.length > 8192)
      return failure(413, "INVENTORY_UPDATE_TOO_LARGE", "The update is too large.");
    JSON.parse(body);
  } catch {
    return failure(400, "INVALID_JSON", "Enter inventory details.");
  }
  try {
    const response = await fetch(adminApiPath(`inventory/${id}/${action}`), {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const data: unknown = await response.json();
    return Response.json(
      response.ok ? InventoryActionResponseSchema.parse(data) : ApiErrorSchema.parse(data),
      { status: response.status, headers },
    );
  } catch {
    return failure(
      503,
      "INVENTORY_UNAVAILABLE",
      "Couldn’t confirm the inventory update. Retry with the same details.",
    );
  }
}
