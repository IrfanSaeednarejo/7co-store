import Link from "next/link";
import { Container } from "../../../../components/ui/primitives";

export default function OrderNotFound() {
  return (
    <main className="py-10">
      <Container>
        <h1 className="font-serif text-3xl">Order request not found</h1>
        <Link
          href="/admin/orders"
          className="mt-4 inline-flex min-h-11 items-center text-accent hover:underline"
        >
          Back to order requests
        </Link>
      </Container>
    </main>
  );
}
