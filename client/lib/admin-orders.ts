import { cookies } from "next/headers";
import {
  AdminOrderCountsSchema,
  AdminOrderResponseSchema,
  AdminOrdersResponseSchema,
} from "@sevenco/shared";
import type { z } from "zod";
import { adminApiPath, adminCookies } from "./admin-session";

export async function adminRead<S extends z.ZodType>(path: string, schema: S) {
  const cookie = adminCookies((await cookies()).toString());
  if (!cookie) return { status: "signed-out" } as const;
  try {
    const result = await fetch(adminApiPath(path), {
      headers: { Cookie: cookie },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (result.status === 401) return { status: "signed-out" } as const;
    if (result.status === 404) return { status: "missing" } as const;
    if (!result.ok) return { status: "error" } as const;
    return { status: "ready", data: schema.parse(await result.json()) } as const;
  } catch {
    return { status: "error" } as const;
  }
}

export const getAdminOrders = (search: string) =>
  adminRead(`orders?${search}`, AdminOrdersResponseSchema);
export const getAdminOrder = (id: string) =>
  adminRead(`orders/${encodeURIComponent(id)}`, AdminOrderResponseSchema);
export const getAdminDashboard = () => adminRead("dashboard", AdminOrderCountsSchema);
