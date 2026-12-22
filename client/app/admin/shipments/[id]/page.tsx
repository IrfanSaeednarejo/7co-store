import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { objectIdSchema } from "@sevenco/shared";
import { AdminWorkspace } from "../../../../components/admin/workspace";
import { Price, StatusPanel } from "../../../../components/ui/primitives";
import { readAdminSession } from "../../../../lib/admin-session";
import { adminLoginPath } from "../../../../lib/admin-path";
import { readStaffApi, type ShipmentDetail } from "../../../../lib/admin-shipments";
import { ShipmentActions } from "./shipment-actions";

export default async function ShipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(adminLoginPath(`/admin/shipments/${id}`));
  if (session.status !== "ready") return <StatusPanel title="Staff session unavailable" error>Try again shortly.</StatusPanel>;
  const result = await readStaffApi<ShipmentDetail>(`shipments/${id}`);
  if (result.status === "missing") notFound();
  if (result.status !== "ready") return <AdminWorkspace initial={session.session}><StatusPanel title="Shipment unavailable" error>Reload to retry.</StatusPanel></AdminWorkspace>;
  const shipment = result.data;
  const order = shipment.order;
  const address = [order.delivery.addressLine1, order.delivery.addressLine2, order.delivery.city, order.delivery.region, order.delivery.postalCode, order.delivery.country].filter(Boolean).join(", ");
  return <AdminWorkspace initial={session.session}>
    <Link href="/admin/shipments" className="text-accent underline">Back to shipments</Link>
    <h1 className="mt-4 font-serif text-3xl">Shipment for {order.reference}</h1>
    <p className="mt-2">Status: {shipment.status.replaceAll("-", " ")} · Revision {shipment.revision}</p>
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <section className="rounded-card border border-interactive bg-surface p-5"><h2 className="text-xl font-semibold">Customer delivery</h2><p className="mt-3">{order.customer.fullName}</p><p>{order.customer.email}</p><p>{order.customer.phone}</p><p className="mt-2">{address}</p></section>
        <section className="rounded-card border border-interactive bg-surface p-5"><h2 className="text-xl font-semibold">Order items and allocation</h2><ul className="mt-3 divide-y divide-interactive">{order.items.map((item) => { const allocation = shipment.reservations.find((row) => row.productId === item.productId); return <li key={item.productId} className="py-3"><p>{item.name} · {item.sku} · {item.quantity} units</p><p className="text-secondary">Allocation: {allocation?.status ?? "missing"} · <Price paisa={BigInt(item.pricePaisa) * BigInt(item.quantity)} /></p></li>; })}</ul><p className="mt-3">Accepted total: <Price paisa={order.totalPaisa} /></p></section>
        <section className="rounded-card border border-interactive bg-surface p-5"><h2 className="text-xl font-semibold">Delivery details</h2><p className="mt-3">Method: {shipment.method}</p>{shipment.courierName && <p>Courier: {shipment.courierName}</p>}{shipment.trackingNumber && <p>Tracking number: {shipment.trackingNumber}</p>}{shipment.manualDetails && <p>Manual delivery: {shipment.manualDetails}</p>}{shipment.failureReason && <p className="mt-3 text-error">Internal failure reason: {shipment.failureReason}</p>}</section>
      </div>
      <div className="space-y-6">
        <ShipmentActions shipment={shipment} csrfToken={session.session.csrfToken} />
        <section className="rounded-card border border-interactive bg-surface p-5"><h2 className="text-xl font-semibold">Shipment timeline</h2><ol className="mt-3 space-y-3">{shipment.events.map((event, index) => <li key={`${event.mutationId}-${index}`} className="border-t border-interactive pt-3"><p>{event.to.replaceAll("-", " ")}</p><p className="text-sm text-secondary">{event.actor.displayName} · <time dateTime={event.at}>{new Date(event.at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</time></p></li>)}</ol></section>
        <section className="rounded-card border border-interactive bg-surface p-5"><h2 className="text-xl font-semibold">Return receipts</h2>{shipment.returns.length ? <ul className="mt-3 space-y-3">{shipment.returns.map((receipt) => <li key={receipt._id} className="border-t border-interactive pt-3"><p>{new Date(receipt.at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })} · {receipt.actor.displayName}</p><p>Reason: {receipt.reason}</p><ul>{receipt.lines.map((line) => <li key={line.productId}>{line.sku}: {line.received} received, {line.sellable} restocked, {line.unsellable} unsellable</li>)}</ul></li>)}</ul> : <p className="mt-3 text-secondary">No return receipts recorded.</p>}</section>
      </div>
    </div>
    <Link href={`/admin/orders/${shipment.orderId}`} className="mt-6 inline-flex min-h-11 items-center text-accent underline">View order request</Link>
  </AdminWorkspace>;
}
