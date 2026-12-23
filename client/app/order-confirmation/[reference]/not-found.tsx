import Link from "next/link";
import { Container } from "../../../components/ui/primitives";
import styles from "./receipt.module.css";

export default function ReceiptNotFound() {
  return (
    <main className={styles.receipt}>
      <Container>
        <h1 className={styles.title}>Order request not found</h1>
        <p className="mt-3 text-secondary">Check the full reference in your confirmation link.</p>
        <Link
          href="/catalog"
          className="mt-4 inline-flex min-h-11 items-center text-accent underline"
        >
          Browse watches
        </Link>
      </Container>
    </main>
  );
}
