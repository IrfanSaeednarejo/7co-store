import type { Metadata } from "next";
import { Dialog } from "../../components/ui/dialog";
import { ProductCard } from "../../components/ui/product-card";
import { Button, Container, Disclosure, StatusPanel } from "../../components/ui/primitives";
import { TextField } from "../../components/ui/text-field";

export const metadata: Metadata = {
  title: "Component review",
  robots: { index: false, follow: false },
};

export default function DesignReview() {
  return (
    <main className="py-12 sm:py-16">
      <Container>
        <h1 className="font-serif text-2xl sm:text-3xl">Component review</h1>
        <p className="mt-3 max-w-prose text-secondary">
          Preview Sevenco Store controls, product information and feedback states with sample data.
        </p>
        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <section aria-labelledby="product-example">
            <h2 id="product-example" className="mb-4 text-lg font-semibold">
              Product card
            </h2>
            <ProductCard
              name="Sample watch"
              href="#sample-specifications"
              paisa={3450000}
              available
              media={
                <div className="grid h-full place-items-center text-sm text-secondary">
                  Photography placeholder
                </div>
              }
            />
            <div id="sample-specifications" className="mt-6">
              <Disclosure label="Specifications">
                <dl className="flex flex-wrap justify-between gap-2">
                  <dt>Case diameter</dt>
                  <dd>38 mm</dd>
                </dl>
              </Disclosure>
            </div>
          </section>
          <div className="space-y-10">
            <section aria-labelledby="actions" className="space-y-4">
              <h2 id="actions" className="text-lg font-semibold">
                Actions
              </h2>
              <div className="flex flex-wrap gap-3">
                <Button>Primary action</Button>
                <Dialog title="Product information" trigger="Open dialog">
                  <p className="text-secondary">Sample product details.</p>
                </Dialog>
                <Dialog title="Cart preview" trigger="Open drawer" placement="end">
                  <p className="text-secondary">Your cart is empty.</p>
                </Dialog>
                <Button pending>Saving…</Button>
                <Button disabled variant="secondary">
                  Unavailable
                </Button>
              </div>
            </section>
            <section aria-labelledby="fields" className="space-y-5">
              <h2 id="fields" className="text-lg font-semibold">
                Fields
              </h2>
              <TextField label="Search watches" type="search" placeholder="Name or reference" />
              <TextField
                label="Email address"
                type="email"
                required
                defaultValue="sample"
                error="Enter a complete email address."
              />
            </section>
            <section aria-labelledby="feedback" className="space-y-3">
              <h2 id="feedback" className="text-lg font-semibold">
                Feedback
              </h2>
              <StatusPanel title="Your cart is empty">Added items will appear here.</StatusPanel>
              <StatusPanel title="Product details unavailable" error>
                Try loading the product again.
              </StatusPanel>
            </section>
          </div>
        </div>
      </Container>
    </main>
  );
}
