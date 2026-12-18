import { Container } from "../../components/ui/primitives";

export default function CatalogLoading() {
  return (
    <main className="py-12">
      <Container>
        <h1 className="mb-6 font-serif text-3xl">Watches</h1>
        <p role="status" className="mb-4 text-secondary">
          Loading watches…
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
