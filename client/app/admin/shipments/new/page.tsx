import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { objectIdSchema, type AdminOrder } from "@sevenco/shared";
import { AdminWorkspace } from "../../../../components/admin/workspace";
import { StatusPanel } from "../../../../components/ui/primitives";
import { readAdminSession } from "../../../../lib/admin-session";
import { adminLoginPath } from "../../../../lib/admin-path";
import { readStaffApi } from "../../../../lib/admin-shipments";
import { PreparationForm } from "./preparation-form";

export default async function Prepare({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const id = (await searchParams).order ?? "";
  if (!objectIdSchema.safeParse(id).success) notFound();
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(adminLoginPath(`/admin/shipments/new?order=${id}`));
  if (session.status !== "ready") return <StatusPanel title="Staff session unavailable" error>Try again shortly.</StatusPanel>;
  const order = await readStaffApi<AdminOrder>(`orders/${id}`);
  if (order.status === "missing") notFound();
  return <AdminWorkspace initial={session.session}><Link href="/admin/shipments" className="text-accent underline">Back to shipments</Link>
    <h1 className="mt-4 font-serif text-3xl">Prepare shipment</h1>
    {order.status === "ready" && order.data.status === "confirmed" && order.data.reservationStatus === "active" && !order.data.shipmentId ? <>
      <p className="mt-3">{order.data.reference} · {order.data.items.reduce((sum, item) => sum + item.quantity, 0)} reserved units</p>
      <PreparationForm orderId={id} csrfToken={session.session.csrfToken} />
    </> : <StatusPanel title="Order cannot be prepared" error>Review the current order status and reservations.</StatusPanel>}
  </AdminWorkspace>;
}
