import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { actionClass, Container, Price, StatusPanel } from "../../../components/ui/primitives";
import { readConfirmation } from "../../../lib/order-data";
import { ReceiptControls } from "./receipt-controls";

export const metadata: Metadata = {
  title: "Order request receipt",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const result = await readConfirmation((await params).reference);
  if (result.status === "missing") notFound();
  return (
    <main className="py-10 sm:py-16">
      <Container>
        <div className="mx-auto max-w-2xl">
          {result.status === "error" ? (
            <>
              <h1 className="mb-4 font-serif text-3xl">Order request receipt</h1>
              <StatusPanel title="This receipt is temporarily unavailable" error>
                <ReceiptControls />
              </StatusPanel>
            </>
          ) : (
            <>
              <h1 className="mb-3 font-serif text-3xl sm:text-4xl">Order request received</h1>
              <p className="mb-6 max-w-prose text-secondary">
                Sevenco Store will contact you about the request. Keep this reference for your
                records.
              </p>
              {result.order.reservationManaged && (
                <p className="mb-5 text-sm text-success">
                  Your requested watch units have been allocated while staff review this order
                  request. Shipment and delivery have not been confirmed.
                </p>
              )}
              <section
                aria-labelledby="reference-title"
                className="mb-6 rounded-card border border-interactive bg-surface p-4 sm:p-5"
              >
                <h2 id="reference-title" className="mb-2 font-semibold">
                  Order reference
                </h2>
                <p className="select-all break-all font-mono text-sm text-primary">
                  {result.order.reference}
                </p>
                <ReceiptControls reference={result.order.reference} />
              </section>
              <section aria-labelledby="receipt-items" className="mb-6">
                <h2 id="receipt-items" className="mb-2 text-lg font-semibold">
                  Requested watches
                </h2>
                <ul className="divide-y divide-interactive">
                  {result.order.items.map(({ name, quantity, pricePaisa }, index) => (
                    <li key={index} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
                      <span className="[overflow-wrap:anywhere]">
                        {name} × {quantity}
                      </span>
                      <Price paisa={BigInt(pricePaisa) * BigInt(quantity)} />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-interactive pt-4 font-semibold">
                  <span>Merchandise subtotal</span>
                  <Price paisa={result.order.subtotalPaisa} />
                </p>
                {result.order.deliveryFeePaisa === null ? (
                  <p className="mt-2 text-sm text-secondary">
                    Delivery charges were not recorded for this historical request.
                  </p>
                ) : (
                  <>
                    <p className="mt-2 flex justify-between gap-2">
                      <span>Delivery</span>
                      <span>
                        {result.order.deliveryFeePaisa === 0 ? (
                          "Free"
                        ) : (
                          <Price paisa={result.order.deliveryFeePaisa} />
                        )}
                      </span>
                    </p>
                    <p className="mt-2 flex justify-between gap-2 font-semibold">
                      <span>Order total</span>
                      <Price paisa={result.order.totalPaisa} />
                    </p>
                    {result.order.taxInclusive && (
                      <p className="mt-2 text-sm text-secondary">
                        Product prices include tax; no separate tax was added.
                      </p>
                    )}
                  </>
                )}
              </section>
              <Link href={`/track-order/${encodeURIComponent(result.order.reference)}`} className="mb-6 inline-flex min-h-11 items-center text-accent underline">Track this order</Link>
            </>
          )}
          <Link
            href="/catalog"
            className={`${actionClass} w-full bg-accent text-canvas hover:bg-accent-hover sm:w-auto`}
          >
            Continue browsing
          </Link>
        </div>
      </Container>
    </main>
  );
}
