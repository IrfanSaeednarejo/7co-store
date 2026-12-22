"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CartTrigger } from "./cart/cart-state";

export function StorefrontHeader() {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <header className="border-b border-interactive">
      <div className="mx-auto flex h-16 max-w-7xl items-center px-5 sm:px-8">
        <Link
          href="/"
          aria-label="Sevenco Store home"
          className="rounded-control text-sm font-semibold tracking-[0.08em]"
        >
          SEVENCO STORE
        </Link>
        <nav aria-label="Main navigation" className="ml-auto flex items-center gap-1 sm:gap-3">
          <Link
            href="/catalog"
            aria-current={pathname === "/catalog" ? "page" : undefined}
            className="inline-flex min-h-11 items-center px-3 text-sm text-secondary hover:text-primary"
          >
            Watches
          </Link>
          <Link href="/compare" aria-current={pathname === "/compare" ? "page" : undefined} className="inline-flex min-h-11 items-center px-2 text-sm text-secondary hover:text-primary">Compare</Link>
          <Link href="/track-order" className="inline-flex min-h-11 items-center px-3 text-sm text-secondary hover:text-primary">
            Track Order
          </Link>
          <CartTrigger />
        </nav>
      </div>
    </header>
  );
}

export function StorefrontFooter() {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <footer className="border-t border-interactive bg-surface">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-5 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-sm font-semibold tracking-[0.08em]"
        >
          SEVENCO STORE
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-5 text-sm text-secondary">
          <Link href="/catalog" className="inline-flex min-h-11 items-center hover:underline">
            Watches
          </Link>
          <Link href="/compare" className="inline-flex min-h-11 items-center hover:underline">Compare</Link>
          <Link href="/cart" className="inline-flex min-h-11 items-center hover:underline">
            Cart
          </Link>
          <Link href="/track-order" className="inline-flex min-h-11 items-center hover:underline">Track Order</Link>
        </nav>
      </div>
    </footer>
  );
}
