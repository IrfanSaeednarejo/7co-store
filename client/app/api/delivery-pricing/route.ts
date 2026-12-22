import { PublicDeliveryQuoteResponseSchema } from "@sevenco/shared";
import { orderApiUrl } from "../../../lib/order-data";

export async function GET() {
  try {
    const response = await fetch(orderApiUrl("delivery-pricing"), {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Delivery pricing unavailable");
    return Response.json(PublicDeliveryQuoteResponseSchema.parse(await response.json()), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      {
        error: {
          code: "DELIVERY_PRICING_UNAVAILABLE",
          message: "Delivery pricing is temporarily unavailable.",
          requestId: crypto.randomUUID(),
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
