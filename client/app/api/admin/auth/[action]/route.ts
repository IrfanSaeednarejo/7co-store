import {
  adminSessionCookies,
  AdminLoginSchema,
  AdminSessionResponseSchema,
  ApiErrorSchema,
} from "@sevenco/shared";
import { adminApiUrl, adminCookies } from "../../../../../lib/admin-session";

type Props = { params: Promise<{ action: string }> };
const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function failure(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, requestId: crypto.randomUUID() } },
    { status, headers: privateHeaders },
  );
}

async function relay(request: Request, action: "login" | "logout" | "session", body?: string) {
  try {
    const outgoing = new Headers();
    const cookie = adminCookies(request.headers.get("cookie") ?? "");
    const csrf = request.headers.get("x-csrf-token");
    const origin = request.headers.get("origin");
    if (cookie) outgoing.set("Cookie", cookie);
    if (csrf && csrf.length <= 100) outgoing.set("X-CSRF-Token", csrf);
    if (origin) outgoing.set("Origin", origin);
    if (body) outgoing.set("Content-Type", "application/json");
    const response = await fetch(adminApiUrl(action), {
      method: request.method,
      headers: outgoing,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const headers = new Headers(privateHeaders);
    for (const value of response.headers.getSetCookie()) {
      if (adminSessionCookies.some((name) => value.startsWith(`${name}=`)))
        headers.append("Set-Cookie", value);
    }
    const retryAfter = response.headers.get("retry-after");
    if (retryAfter) headers.set("Retry-After", retryAfter);
    if (response.status === 204) return new Response(null, { status: 204, headers });
    const data: unknown = await response.json();
    const payload = response.ok
      ? AdminSessionResponseSchema.parse(data)
      : ApiErrorSchema.parse(data);
    return Response.json(payload, { status: response.status, headers });
  } catch {
    return failure(503, "ADMIN_AUTH_UNAVAILABLE", "Staff sign-in is temporarily unavailable.");
  }
}

export async function GET(request: Request, { params }: Props) {
  if ((await params).action !== "session")
    return failure(404, "NOT_FOUND", "This route is unavailable.");
  if (["same-site", "cross-site"].includes(request.headers.get("sec-fetch-site") ?? "")) {
    return failure(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  }
  return relay(request, "session");
}

export async function POST(request: Request, { params }: Props) {
  const { action } = await params;
  if (action !== "login" && action !== "logout")
    return failure(404, "NOT_FOUND", "This route is unavailable.");
  const origin = process.env.ADMIN_APP_ORIGIN || new URL(request.url).origin;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return failure(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  }
  if (action === "logout") return relay(request, action);
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    return failure(415, "ADMIN_INVALID_REQUEST", "Use the staff sign-in form.");
  }

  const reader = request.body?.getReader();
  if (!reader) return failure(400, "ADMIN_INVALID_INPUT", "Enter your email and password.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return failure(413, "ADMIN_INVALID_INPUT", "The sign-in details are too long.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    const input = AdminLoginSchema.safeParse(JSON.parse(text + decoder.decode()));
    if (!input.success)
      return failure(422, "ADMIN_INVALID_INPUT", "Enter a valid email address and password.");
    return relay(request, action, JSON.stringify(input.data));
  } catch {
    return failure(400, "ADMIN_INVALID_INPUT", "Enter your email and password.");
  }
}
