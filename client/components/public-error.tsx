"use client";

import Link from "next/link";
import { Container } from "./ui/primitives";
import styles from "./public-not-found.module.css";

export function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className={styles.page}>
      <Container>
        <div className={styles.content}>
          <h1>Something went wrong</h1>
          <p>We could not display this page. Try again, or return to the watches.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={reset}>Try again</button>
            <Link href="/catalog" className={styles.secondary}>Browse watches</Link>
          </div>
        </div>
      </Container>
    </main>
  );
}
