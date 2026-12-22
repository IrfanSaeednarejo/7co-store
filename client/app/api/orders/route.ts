import { relayOrder } from "../../../lib/order-data";
import { CreateOrderRequestSchema, LegacyCreateOrderRequestSchema } from "@sevenco/shared";

const headers = { "Cache-Control": "no-store" };

function failure(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, requestId: crypto.randomUUID() } },
    { status, headers },
  );
}

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    return failure(415, "INVALID_CONTENT_TYPE", "Send the order request as JSON.");
  }
  const reader = request.body?.getReader();
  if (!reader) return failure(400, "INVALID_JSON", "Enter your order details.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  let input: unknown;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 32768) {
        await reader.cancel();
        return failure(413, "ORDER_TOO_LARGE", "The request is too large.");
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    input = JSON.parse(body + decoder.decode());
  } catch {
    return failure(400, "INVALID_JSON", "Enter your order details.");
  }
  const validated = CreateOrderRequestSchema.safeParse(input);
  const legacy = validated.success ? null : LegacyCreateOrderRequestSchema.safeParse(input);
  if (!validated.success && !legacy?.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of validated.error.issues) {
      (fieldErrors[issue.path.join(".") || "_form"] ??= []).push(issue.message);
    }
    return Response.json(
      {
        error: {
          code: "INVALID_ORDER",
          message: "Check your order details.",
          fieldErrors,
          requestId: crypto.randomUUID(),
        },
      },
      { status: 422, headers },
    );
  }
  try {
    const result = await relayOrder(JSON.stringify(validated.success ? validated.data : legacy!.data));
    return Response.json(result.body, {
      status: result.status,
      headers: {
        ...headers,
        ...(result.retryAfter ? { "Retry-After": result.retryAfter } : {}),
      },
    });
  } catch {
    return failure(
      503,
      "ORDER_SERVICE_UNAVAILABLE",
      "Couldn’t reach the order service. Try again with the same details.",
    );
  }
}
