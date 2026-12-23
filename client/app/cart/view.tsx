"use client";

import Link from "next/link";
import { useRef } from "react";
import { CartContents } from "../../components/cart/cart-contents";
import { Container } from "../../components/ui/primitives";
import styles from "../../components/cart/cart.module.css";

export function CartPage({
  returnedFromEmptyCheckout = false,
}: {
  returnedFromEmptyCheckout?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <main className={styles.page}>
      <Container>
        <nav
          aria-label="Breadcrumb"
          className={styles.breadcrumb}
        >
          <Link href="/catalog" className="inline-flex min-h-11 items-center hover:underline">
            Watches
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Cart</span>
        </nav>
        <h1 tabIndex={-1} ref={heading} className={styles.pageTitle}>
          Your cart
        </h1>
        {returnedFromEmptyCheckout && (
          <p role="status" className="mb-4 text-secondary">
            Add a watch to your cart to continue to checkout.
          </p>
        )}
        <CartContents afterRemove={() => heading.current?.focus()} />
      </Container>
    </main>
  );
}
