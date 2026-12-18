import Link from "next/link";
import { Container } from "../../../components/ui/primitives";

export default function ProductNotFound() {
  return (
    <main className="py-14 sm:py-20">
      <Container>
        <h1 className="font-serif text-3xl">Watch not found</h1>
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
