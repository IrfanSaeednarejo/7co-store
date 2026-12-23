import Link from "next/link";
import { Container } from "./ui/primitives";
import styles from "./public-not-found.module.css";

export function PublicNotFound({ tracking = false }: { tracking?: boolean }) {
  return (
    <main className={styles.page}>
      <Container>
        <div className={styles.content}>
          <h1>{tracking ? "Order progress not found" : "Page not found"}</h1>
          <p>{tracking ? "Check the full private reference and try again." : "This page may have moved or may no longer be available."}</p>
          <div className={styles.actions}>
            {tracking && <Link href="/track-order" className={styles.primary}>Try another reference</Link>}
            <Link href="/catalog" className={tracking ? styles.secondary : styles.primary}>Browse watches</Link>
          </div>
        </div>
      </Container>
    </main>
  );
}
