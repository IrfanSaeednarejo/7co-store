import { z } from "zod";
import { slugSchema } from "@sevenco/shared";

export const cartStorageKey = "sevenco.cart.v1";
const changeEvent = "sevenco:cart-change";
const lineSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/),
  slug: slugSchema,
  pricePaisa: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  quantity: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type CartLine = z.infer<typeof lineSchema>;

export function subscribeToCart(notify: () => void) {
  const storageChanged = (event: StorageEvent) => {
    if (event.key === cartStorageKey || event.key === null) notify();
  };
  window.addEventListener("storage", storageChanged);
  window.addEventListener(changeEvent, notify);
  return () => {
    window.removeEventListener("storage", storageChanged);
    window.removeEventListener(changeEvent, notify);
  };
}

export function readCartSnapshot() {
  try {
    return localStorage.getItem(cartStorageKey) ?? "[]";
  } catch {
    return null;
  }
}

export function parseCart(snapshot: string) {
  const lines = z.array(lineSchema).parse(JSON.parse(snapshot));
  if (new Set(lines.map(({ productId }) => productId)).size !== lines.length) {
    throw new Error("Duplicate cart lines.");
  }
  return lines;
}

function readCart() {
  const snapshot = readCartSnapshot();
  if (snapshot === null) throw new Error("Cart storage is unavailable.");
  return parseCart(snapshot);
}

function writeCart(lines: CartLine[]) {
  localStorage.setItem(cartStorageKey, JSON.stringify(lines));
  window.dispatchEvent(new Event(changeEvent));
}

export function clearCart() {
  writeCart([]);
}

export function updateCartLine(
  productId: string,
  change: Partial<Pick<CartLine, "quantity" | "pricePaisa">>,
) {
  writeCart(
    readCart().map((item) =>
      item.productId === productId ? lineSchema.parse({ ...item, ...change }) : item,
    ),
  );
}

export function removeCartLine(productId: string) {
  writeCart(readCart().filter((item) => item.productId !== productId));
}

export function removeSubmittedCartLines(submitted: CartLine[]) {
  const byId = new Map(submitted.map((line) => [line.productId, line]));
  writeCart(
    readCart().filter((current) => {
      const sent = byId.get(current.productId);
      return (
        !sent ||
        current.slug !== sent.slug ||
        current.quantity !== sent.quantity ||
        current.pricePaisa !== sent.pricePaisa
      );
    }),
  );
}

export function saveCartSelection(line: CartLine, limit: number | null) {
  const lines = readCart();
  const previous = lines.find((item) => item.productId === line.productId);
  const quantity = (previous?.quantity ?? 0) + line.quantity;
  if (!Number.isSafeInteger(quantity) || (limit !== null && quantity > limit)) return false;
  const next = lineSchema.parse({ ...line, quantity });
  writeCart(
    previous
      ? lines.map((item) => (item.productId === line.productId ? next : item))
      : [...lines, next],
  );
  return true;
}
