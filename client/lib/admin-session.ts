import { cookies } from "next/headers";
import { cache } from "react";
import { adminSessionCookies, AdminSessionResponseSchema } from "@sevenco/shared";

export function adminApiUrl(action: "login" | "logout" | "session") {
  return adminApiPath(`auth/${action}`);
}

export function adminApiPath(path: string) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1";
  const url = new URL(base);
  const localHttp =
    url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((!localHttp && url.protocol !== "https:") || url.username || url.password) {
    throw new Error("Staff authentication requires an HTTPS API or a loopback connection.");
  }
  return `${url.origin}${url.pathname.replace(/\/$/, "")}/admin/${path}`;
}

export function adminCookies(cookieHeader: string) {
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter((part) => adminSessionCookies.some((name) => part.startsWith(`${name}=`)))
    .join("; ");
}

export const readAdminSession = cache(async () => {
  const header = adminCookies((await cookies()).toString());
  if (!header) return { status: "signed-out" } as const;
  try {
    const response = await fetch(adminApiUrl("session"), {
      headers: { Cookie: header },
      cache: "no-store",
      signal: AbortSignal.timeout(6500),
    });
    if (response.status === 401) return { status: "signed-out" } as const;
    if (!response.ok) return { status: "unavailable" } as const;
    const { data } = AdminSessionResponseSchema.parse(await response.json());
    return { status: "ready", session: data } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
});
