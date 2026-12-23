"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { parseCart, readCartSnapshot, subscribeToCart } from "../../lib/cart-handoff";
import { Button } from "../ui/primitives";
import { CartContents } from "./cart-contents";
import styles from "./cart.module.css";
import { CartContext, listingSchema, useCart, type CartState, type Listing } from "./cart-context";
import { CartVerificationResponseSchema, PublicDeliveryQuoteResponseSchema, type DeliveryQuote } from "@sevenco/shared";

function readLines(snapshot: string | null | undefined): Pick<CartState, "lines" | "storage"> {
  if (snapshot === undefined) return { lines: [], storage: "loading" };
  if (snapshot === null) return { lines: [], storage: "blocked" };
  try {
    return { lines: parseCart(snapshot), storage: "ready" };
  } catch {
    return { lines: [], storage: "invalid" };
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribeToCart, readCartSnapshot, () => undefined);
  const { lines, storage } = useMemo(() => readLines(snapshot), [snapshot]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; listings: Record<string, Listing> }>();
  const [pricingResult, setPricingResult] = useState<{ revision: number; quote?: DeliveryQuote }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const drawerHeading = useRef<HTMLHeadingElement>(null);
  const productKey = JSON.stringify(lines.map(({ productId, slug }) => [productId, slug]));
  const key = `${pathname === "/checkout" ? "checkout" : "cart"}:${revision}:${productKey}`;
  const visible = drawerOpen || pathname === "/cart" || pathname === "/checkout";

  useEffect(() => {
    if (!visible || !lines.length) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/delivery-pricing", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Delivery pricing unavailable");
        const quote = PublicDeliveryQuoteResponseSchema.parse(await response.json()).data;
        if (!controller.signal.aborted) setPricingResult({ revision, quote });
      } catch {
        if (!controller.signal.aborted) setPricingResult({ revision });
      }
    })();
    return () => controller.abort();
  }, [visible, revision, lines.length]);

  useEffect(() => {
    if (!visible || productKey === "[]") return;
    const controller = new AbortController();
    const products: [string, string][] = JSON.parse(productKey);
    void (async () => {
      const listings: Record<string, Listing> = {};
      // Each request is bounded to 20 public product identifiers.
      for (let offset = 0; offset < products.length; offset += 20) {
        if (controller.signal.aborted) return;
        const batch = products.slice(offset, offset + 20);
        try {
          const response = await fetch("/api/cart/verify", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ products: batch.map(([id, slug]) => ({ id, slug })) }), signal: controller.signal });
          if (!response.ok) throw new Error("Cart verification unavailable");
          const checked = CartVerificationResponseSchema.parse(await response.json()).data;
          for (const [id, slug] of batch) {
            const item = checked.find((entry) => entry.id === id && entry.slug === slug);
            if (!item) listings[id] = { state: "error" };
            else if (item.state === "missing") listings[id] = { state: "missing" };
            else {
              const data = listingSchema.safeParse(item);
              listings[id] = data.success ? { state: "ready", data: data.data } : { state: "error" };
            }
          }
        } catch {
          if (controller.signal.aborted) return;
          for (const [id] of batch) listings[id] = { state: "error" };
        }
      }
      if (!controller.signal.aborted) setResult({ key, listings });
    })();
    return () => controller.abort();
  }, [key, productKey, visible]);

  function openDrawer(opener?: HTMLElement | null, message = "") {
    const element = dialog.current;
    if (!element || element.open) return;
    trigger.current =
      opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    element.showModal();
    drawerHeading.current?.focus();
    setAnnouncement(message);
    setRevision((previous) => previous + 1);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    if (!dialog.current?.open) return;
    dialog.current.close();
    setDrawerOpen(false);
    const opener = trigger.current;
    trigger.current = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  return (
    <CartContext.Provider
      value={{
        lines,
        storage,
        listings: result?.key === key ? result.listings : undefined,
        deliveryPricing: pricingResult?.revision !== revision ? { state: "loading" } : pricingResult.quote ? { state: "ready", quote: pricingResult.quote } : { state: "error" },
        refresh: () => setRevision((previous) => previous + 1),
        openDrawer,
        closeDrawer,
      }}
    >
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="cart-drawer-title"
        className={`cart-drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-canvas p-5 text-primary shadow-overlay backdrop:bg-black/70 sm:max-w-xl sm:border-l sm:border-interactive sm:p-7 ${pathname === "/admin" || pathname.startsWith("/admin/") ? "" : styles.drawer}`}
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              "a[href], button:not(:disabled), input:not(:disabled)",
            ),
          ].filter((element) => element.getClientRects().length > 0);
          const first = controls[0];
          const last = controls.at(-1);
          const active = document.activeElement;
          const outsideControls = !controls.some((element) => element === active);
          if (event.shiftKey && (active === first || outsideControls)) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && (active === last || outsideControls)) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-interactive pb-4">
          <h2
            id="cart-drawer-title"
            tabIndex={-1}
            ref={drawerHeading}
            className={pathname === "/admin" || pathname.startsWith("/admin/") ? "font-serif text-2xl" : styles.drawerTitle}
          >
            Your cart
          </h2>
          <Button variant="secondary" onClick={closeDrawer}>
            Close
          </Button>
        </div>
        <p role="status" className="mb-4 text-sm text-success empty:mb-0">
          {announcement}
        </p>
        {drawerOpen && <CartContents inDrawer afterRemove={() => drawerHeading.current?.focus()} />}
      </dialog>
    </CartContext.Provider>
  );
}

export function CartTrigger() {
  const { lines, openDrawer } = useCart();
  const count = lines.reduce((total, { quantity }) => total + BigInt(quantity), BigInt(0));
  return (
    <Button
      variant="secondary"
      aria-haspopup="dialog"
      onClick={(event) => openDrawer(event.currentTarget)}
    >
      {count > BigInt(99) ? "Cart (99+)" : count > BigInt(0) ? `Cart (${count})` : "Cart"}
    </Button>
  );
}
