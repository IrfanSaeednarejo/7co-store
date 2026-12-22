import { CartVerificationRequestSchema, CartVerificationResponseSchema } from "@sevenco/shared";
import { orderApiUrl } from "../../../../lib/order-data";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return Response.json({ error: "INVALID_CONTENT_TYPE" }, { status: 415, headers });
  try {
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ error: "INVALID_BODY" }, { status: 400, headers });
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > 4096) { await reader.cancel(); return Response.json({ error: "INVALID_BODY" }, { status: 413, headers }); }
      chunks.push(part.value);
    }
    const body = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    const parsed = CartVerificationRequestSchema.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)));
    if (!parsed.success) return Response.json({ error: "INVALID_BODY" }, { status: 400, headers });
    const upstream = await fetch(orderApiUrl("products/verify"), { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data), cache: "no-store", signal: AbortSignal.timeout(6500) });
    if (!upstream.ok) throw new Error("Cart verification unavailable");
    return Response.json(CartVerificationResponseSchema.parse(await upstream.json()), { headers });
  } catch {
    return Response.json({ error: "CART_VERIFICATION_UNAVAILABLE" }, { status: 503, headers });
  }
}
