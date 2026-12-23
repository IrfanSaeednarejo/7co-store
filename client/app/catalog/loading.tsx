import { Container } from "../../components/ui/primitives";
import styles from "./catalog.module.css";

export default function CatalogLoading() {
  return (
    <main className={styles.catalog}>
      <Container>
        <div className={styles.heading}><h1>Watches</h1></div>
        <p role="status" className="mb-4 text-secondary">
          Loading watchesâ€¦
        </p>
        <div aria-hidden="true" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="aspect-[4/5] rounded-card bg-raised" />
          ))}
        </div>
      </Container>
    </main>
  );
}

