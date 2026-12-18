import {
  ApiErrorSchema,
  OrderConfirmationResponseSchema,
  OrderCreatedResponseSchema,
  OrderReferenceSchema,
} from "@sevenco/shared";

export function orderApiUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1";
  return `${base.replace(/\/$/, "")}/${path}`;
}

export async function readConfirmation(reference: string) {
  if (!OrderReferenceSchema.safeParse(reference).success) return { status: "missing" } as const;
  try {
    const response = await fetch(
      orderApiUrl(`orders/confirmation/${encodeURIComponent(reference)}`),
      {
        cache: "no-store",
        signal: AbortSignal.timeout(6500),
      },
    );
    if (response.status === 404) return { status: "missing" } as const;
    if (!response.ok) return { status: "error" } as const;
    const parsed = OrderConfirmationResponseSchema.parse(await response.json());
    return { status: "ready", order: parsed.data } as const;
  } catch {
    return { status: "error" } as const;
  }
}

export async function relayOrder(body: string) {
  const response = await fetch(orderApiUrl("orders"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const payload: unknown = await response.json();
  return {
    status: response.status,
    body: response.ok ? OrderCreatedResponseSchema.parse(payload) : ApiErrorSchema.parse(payload),
    retryAfter: response.headers.get("retry-after"),
  };
}
