import Link from "next/link";
import { Container } from "../../../components/ui/primitives";
import styles from "./product.module.css";

export default function ProductNotFound() {
  return (
    <main className={styles.product}>
      <Container>
        <h1 className={styles.errorTitle}>Watch not found</h1>
        <p className="mt-3 text-secondary">This watch may no longer be listed.</p>
        <Link
          href="/catalog"
          className="mt-4 inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          Browse watches
        </Link>
      </Container>
    </main>
  );
}
