import { AdminOrderResponseSchema, ApiErrorSchema, objectIdSchema } from "@sevenco/shared";
import { adminApiPath, adminCookies } from "../../../../../../lib/admin-session";

const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function failure(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, requestId: crypto.randomUUID() } },
    { status, headers: privateHeaders },
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; action: string }> },
) {
  const { id, action } = await params;
  if (!objectIdSchema.safeParse(id).success || (action !== "status" && action !== "notes")) {
    return failure(404, "NOT_FOUND", "This route is unavailable.");
  }
  const origin = process.env.ADMIN_APP_ORIGIN || new URL(request.url).origin;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return failure(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  }
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    return failure(415, "INVALID_CONTENT_TYPE", "Send the order update as JSON.");
  }
  const cookie = adminCookies(request.headers.get("cookie") ?? "");
  if (!cookie) return failure(401, "ADMIN_SIGN_IN_REQUIRED", "Sign in to continue.");
  const csrf = request.headers.get("x-csrf-token");
  if (!csrf || !/^[A-Za-z0-9_-]{43}$/.test(csrf)) {
    return failure(403, "ADMIN_CSRF_REJECTED", "This request was blocked.");
  }

  const reader = request.body?.getReader();
  if (!reader) return failure(400, "INVALID_JSON", "Enter your order update.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return failure(413, "UPDATE_TOO_LARGE", "The order update is too large.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    JSON.parse(text);
  } catch {
    return failure(400, "INVALID_JSON", "Enter your order update.");
  }

  try {
    const response = await fetch(adminApiPath(`orders/${id}/${action}`), {
      method: "PATCH",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
      },
      body: text,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const data: unknown = await response.json();
    const payload = response.ok ? AdminOrderResponseSchema.parse(data) : ApiErrorSchema.parse(data);
    return Response.json(payload, { status: response.status, headers: privateHeaders });
  } catch {
    return failure(503, "ADMIN_ORDERS_UNAVAILABLE", "Couldn’t save the change. Try again.");
  }
}
