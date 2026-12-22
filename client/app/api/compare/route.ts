import { z } from "zod";
import { ProductDetailResponseSchema, slugSchema } from "@sevenco/shared";
import { orderApiUrl } from "../../../lib/order-data";

const inputSchema = z.strictObject({ slugs: z.array(slugSchema).min(1).max(3).refine((items) => new Set(items).size === items.length) });
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (request.headers.get("sec-fetch-site") === "cross-site" || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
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
      if (length > 500) { await reader.cancel(); return Response.json({ error: "INVALID_BODY" }, { status: 413, headers }); }
      chunks.push(part.value);
    }
    const body = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    const input = inputSchema.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)));
    if (!input.success) return Response.json({ error: "INVALID_BODY" }, { status: 400, headers });
    const data = await Promise.all(input.data.slugs.map(async (slug) => {
      const response = await fetch(orderApiUrl(`products/${encodeURIComponent(slug)}`), { cache: "no-store", signal: AbortSignal.timeout(6500) });
      if (response.status === 404) return { slug, state: "missing" as const };
      if (!response.ok) throw new Error("Catalog unavailable");
      return { slug, state: "ready" as const, product: ProductDetailResponseSchema.parse(await response.json()).data };
    }));
    return Response.json({ data }, { headers });
  } catch { return Response.json({ error: "COMPARISON_UNAVAILABLE" }, { status: 503, headers }); }
}
