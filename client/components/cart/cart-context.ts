"use client";

import { createContext, useContext } from "react";
import { z } from "zod";
import { CatalogImageSchema } from "@sevenco/shared";
import type { DeliveryQuote } from "@sevenco/shared";
import type { CartLine } from "../../lib/cart-handoff";

export const listingSchema = z.object({
  id: z.string(),
  name: z.string(),
  pricePaisa: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  available: z.boolean(),
  quantityLimit: z.number().int().nonnegative().nullable(),
  image: CatalogImageSchema.nullable(),
});

export type Listing =
  { state: "ready"; data: z.infer<typeof listingSchema> } | { state: "missing" | "error" };
export type CartState = {
  lines: CartLine[];
  storage: "loading" | "ready" | "blocked" | "invalid";
  listings: Record<string, Listing> | undefined;
  deliveryPricing: { state: "loading" | "error" } | { state: "ready"; quote: DeliveryQuote };
  refresh: () => void;
  openDrawer: (opener?: HTMLElement | null, announcement?: string) => void;
  closeDrawer: () => void;
};

export const CartContext = createContext<CartState | null>(null);

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("CartProvider is missing.");
  return cart;
}
