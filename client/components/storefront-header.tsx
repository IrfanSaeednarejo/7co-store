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
            className="inline-flex min-h-11 items-center px-3 text-sm text-secondary hover:text-primary"
          >
            Watches
          </Link>
          <CartTrigger />
        </nav>
      </div>
    </header>
  );
}
