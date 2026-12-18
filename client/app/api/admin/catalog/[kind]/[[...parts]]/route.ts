import { ApiErrorSchema, objectIdSchema } from "@sevenco/shared";
import { adminApiPath, adminCookies } from "../../../../../../lib/admin-session";

type Props = { params: Promise<{ kind: string; parts?: string[] }> };
const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const commands = new Set(["products", "categories", "brands"]);
function error(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, requestId: crypto.randomUUID() } },
    { status, headers: privateHeaders },
  );
}

async function mutate(request: Request, { params }: Props) {
  const { kind, parts = [] } = await params;
  const [id] = parts;
  const creating = request.method === "POST";
  const valid = commands.has(kind)
    ? creating
      ? parts.length === 0
      : parts.length === 1 && objectIdSchema.safeParse(id).success
    : kind === "uploads" &&
      creating &&
      parts.length === 1 &&
      (id === "signature" || id === "verify");
  if (!valid) return error(404, "NOT_FOUND", "This route is unavailable.");

  const origin = process.env.ADMIN_APP_ORIGIN || new URL(request.url).origin;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return error(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  }
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    return error(415, "INVALID_CONTENT_TYPE", "Send the catalog update as JSON.");
  }
  const cookie = adminCookies(request.headers.get("cookie") ?? "");
  if (!cookie) return error(401, "ADMIN_SIGN_IN_REQUIRED", "Sign in to continue.");
  const csrf = request.headers.get("x-csrf-token");
  if (!csrf || !/^[A-Za-z0-9_-]{43}$/.test(csrf))
    return error(403, "ADMIN_CSRF_REJECTED", "This request was blocked.");

  const reader = request.body?.getReader();
  if (!reader) return error(400, "INVALID_JSON", "Enter a catalog update.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return error(413, "CATALOG_UPDATE_TOO_LARGE", "The catalog update is too large.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    JSON.parse(text);
  } catch {
    return error(400, "INVALID_JSON", "Enter a catalog update.");
  }
  try {
    const result = await fetch(adminApiPath(id ? `${kind}/${id}` : kind), {
      method: request.method,
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
      },
      body: text,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (result.status === 204) return new Response(null, { status: 204, headers: privateHeaders });
    const data: unknown = await result.json();
    return Response.json(result.ok ? data : ApiErrorSchema.parse(data), {
      status: result.status,
      headers: privateHeaders,
    });
  } catch {
    return error(
      503,
      "ADMIN_CATALOG_UNAVAILABLE",
      "Couldn’t complete the catalog operation. Try again.",
    );
  }
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
