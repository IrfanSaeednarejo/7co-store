"use client";

import Link from "next/link";
import { useRef } from "react";
import { CartContents } from "../../components/cart/cart-contents";
import { Container } from "../../components/ui/primitives";

export function CartPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <main className="py-8 sm:py-12">
      <Container>
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex items-center gap-2 text-sm text-secondary"
        >
          <Link href="/catalog" className="inline-flex min-h-11 items-center hover:underline">
            Watches
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Cart</span>
        </nav>
        <h1 tabIndex={-1} ref={heading} className="mb-8 font-serif text-3xl sm:text-4xl">
          Your cart
        </h1>
        <CartContents afterRemove={() => heading.current?.focus()} />
      </Container>
    </main>
  );
}
