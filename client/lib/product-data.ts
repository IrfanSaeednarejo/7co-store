import { cache } from "react";
import {
  ProductDetailResponseSchema,
  slugSchema,
  type ProductDetailResponse,
} from "@sevenco/shared";

type Result = { status: "ready"; product: ProductDetailResponse } | { status: "missing" | "error" };

export const getProduct = cache(async (slug: string): Promise<Result> => {
  if (!slugSchema.safeParse(slug).success) return { status: "missing" };
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1";
  try {
    const response = await fetch(
      `${base.replace(/\/$/, "")}/products/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(6500),
      },
    );
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    return { status: "ready", product: ProductDetailResponseSchema.parse(await response.json()) };
  } catch {
    return { status: "error" };
  }
});
