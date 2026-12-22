import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderReferenceSchema, TrackingResponseSchema } from "@sevenco/shared";
import { Container, Price, StatusPanel } from "../../../components/ui/primitives";
import { orderApiUrl } from "../../../lib/order-data";
import { CopyTrackingLink } from "./copy-link";

export const metadata: Metadata = { title: "Order tracking", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Tracking({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!OrderReferenceSchema.safeParse(reference).success) notFound();
  let data: ReturnType<typeof TrackingResponseSchema.parse>["data"] | null = null;
  let unavailable = false;
  let missing = false;
  try {
    const response = await fetch(orderApiUrl(`orders/tracking/${encodeURIComponent(reference)}`), { cache: "no-store", signal: AbortSignal.timeout(6500) });
    if (response.status === 404) missing = true;
    else if (!response.ok) unavailable = true;
    else data = TrackingResponseSchema.parse(await response.json()).data;
  } catch { unavailable = true; }
  if (missing) notFound();
  return <main className="py-12"><Container><div className="mx-auto max-w-2xl">
    <Link href="/track-order" className="text-accent underline">Track another order</Link>
    <h1 className="mt-4 font-serif text-3xl">Order progress</h1>
    {unavailable || !data ? <StatusPanel title="Tracking is temporarily unavailable" error>Try again shortly.</StatusPanel> : <>
      <p className="mt-4 select-all break-all font-mono">{data.reference}</p>
      <div className="mt-2"><CopyTrackingLink /></div>
      <p className="mt-2 text-secondary">Request status: {data.requestStatus}</p>
      <section className="mt-6 rounded-card border border-interactive bg-surface p-5" aria-labelledby="shipment-title">
        <h2 id="shipment-title" className="text-xl font-semibold">Shipment</h2>
        {data.shipment ? <>
          <p className="mt-2">{data.shipment.status.replaceAll("-", " ")}</p>
          {data.shipment.method === "courier" && data.shipment.courierName && <p className="mt-2">Courier: {data.shipment.courierName}</p>}
          {data.shipment.trackingNumber && <p className="mt-1 select-all break-all">Tracking number: {data.shipment.trackingNumber}</p>}
          {data.shipment.method === "manual" && <p className="mt-2 text-secondary">Manual delivery is being handled by staff.</p>}
          {data.shipment.status === "delivery-failed" && <p className="mt-2 text-secondary">A delivery exception needs staff review.</p>}
          {data.shipment.returnedUnits > 0 && <p className="mt-2">Returned units received: {data.shipment.returnedUnits}. Staff are reviewing the return.</p>}
          <ol className="mt-4 space-y-2 border-t border-interactive pt-4">
            {data.shipment.events.map((event, index) => <li key={index} className="flex flex-wrap justify-between gap-2"><span>{event.status.replaceAll("-", " ")}</span><time dateTime={event.at.toISOString()} className="text-secondary">{event.at.toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</time></li>)}
          </ol>
        </> : <p className="mt-2 text-secondary">{data.requestStatus === "cancelled" ? "The request was cancelled." : "No managed shipment has been prepared."}</p>}
      </section>
      <section className="mt-6" aria-labelledby="summary-title"><h2 id="summary-title" className="text-xl font-semibold">Accepted order</h2>
        <ul className="mt-3 divide-y divide-interactive">{data.items.map((item, index) => <li key={index} className="flex justify-between gap-4 py-3"><span>{item.name} × {item.quantity}</span><Price paisa={BigInt(item.pricePaisa) * BigInt(item.quantity)} /></li>)}</ul>
        <p className="mt-3 flex justify-between gap-4"><span>Total</span><Price paisa={data.totalPaisa} /></p>
      </section>
    </>}
  </div></Container></main>;
}
