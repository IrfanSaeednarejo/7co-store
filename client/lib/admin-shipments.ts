import { cookies } from "next/headers";
import { adminApiPath, adminCookies } from "./admin-session";

export type ShipmentView = {
  id: string; orderId: string; status: string; method: "courier" | "manual";
  courierName: string | null; trackingNumber: string | null; manualDetails: string | null;
  preparedAt: string; dispatchedAt: string | null; deliveredAt: string | null;
  failedAt: string | null; failureReason: string | null; returnedAt: string | null; revision: number;
  events: { mutationId: string; from?: string; to: string; at: string; actor: { displayName: string } }[];
  returns: { _id: string; at: string; reason: string; actor: { displayName: string }; lines: { productId: string; sku: string; received: number; sellable: number; unsellable: number; inspectionOutcome: string }[] }[];
};
export type ShipmentDetail = ShipmentView & {
  order: { reference: string; status: string; submittedAt: string; currency: "PKR"; subtotalPaisa: number; deliveryFeePaisa?: number; totalPaisa: number;
    customer: { fullName: string; email: string; phone: string }; delivery: { addressLine1: string; addressLine2?: string; city: string; region?: string; postalCode?: string; country: string };
    items: { productId: string; name: string; sku: string; quantity: number; pricePaisa: number }[] };
  reservations: { productId: string; quantity: number; status: string }[];
};
export async function readStaffApi<T>(path: string): Promise<{ status: "ready"; data: T; meta?: { page: number; totalPages: number; totalItems: number; awaitingPreparation: number } } | { status: "missing" | "signed-out" | "error" }> {
  const cookie = adminCookies((await cookies()).toString());
  if (!cookie) return { status: "signed-out" };
  try {
    const response = await fetch(adminApiPath(path), { headers: { Cookie: cookie }, cache: "no-store", signal: AbortSignal.timeout(6500) });
    if (response.status === 401) return { status: "signed-out" };
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    const payload = await response.json() as { data: T; meta?: { page: number; totalPages: number; totalItems: number; awaitingPreparation: number } };
    return { status: "ready", data: payload.data, meta: payload.meta };
  } catch { return { status: "error" }; }
}
