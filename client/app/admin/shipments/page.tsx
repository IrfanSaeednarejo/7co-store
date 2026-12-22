import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { StatusPanel } from "../../../components/ui/primitives";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath } from "../../../lib/admin-path";
import { readStaffApi, type ShipmentView } from "../../../lib/admin-shipments";
import { ShipmentQueueQuerySchema } from "@sevenco/shared";

export default async function Shipments({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(adminLoginPath("/admin/shipments"));
  if (session.status !== "ready") return <StatusPanel title="Staff session unavailable" error>Try again shortly.</StatusPanel>;
  const parsed = ShipmentQueueQuerySchema.safeParse(await searchParams);
  const filters = parsed.success ? parsed.data : ShipmentQueueQuerySchema.parse({});
  const { q = "", status = "", returns = "", from = "", to = "", sort, page } = filters;
  const query = new URLSearchParams({ page: String(page), sort });
  for (const [key, value] of Object.entries({ q, status, returns, from, to })) if (value) query.set(key, value);
  const [list, waiting] = await Promise.all([
    parsed.success ? readStaffApi<(ShipmentView & { order?: { reference: string; status: string } })[]>(`shipments?${query}`) : Promise.resolve({ status: "error" as const }),
    readStaffApi<{ orderId: string; reference: string; submittedAt: string; units: number }[]>("shipments/awaiting-preparation"),
  ]);
  return <AdminWorkspace initial={session.session}>
    <h1 className="font-serif text-3xl">Shipments</h1>
    <p className="mt-2 text-secondary">Prepare confirmed orders, dispatch all reserved units together, and manage delivery exceptions.</p>
    <section className="mt-8" aria-labelledby="waiting-title"><h2 id="waiting-title" className="text-xl font-semibold">Awaiting preparation</h2>
      <p className="mt-1 text-sm text-secondary">Showing up to 200 oldest confirmed orders without a shipment.</p>
      {waiting.status === "ready" ? waiting.data.length ? <ul className="mt-3 space-y-2">{waiting.data.map((order) => <li key={order.orderId} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-interactive bg-surface p-4"><span>{order.reference} · {order.units} units</span><Link href={`/admin/shipments/new?order=${order.orderId}`} className="text-accent underline">Prepare shipment</Link></li>)}</ul> : <p className="mt-3 text-secondary">No confirmed orders are awaiting preparation.</p> : <StatusPanel title="Preparation queue unavailable" error>Reload to retry.</StatusPanel>}
    </section>
    <section className="mt-8" aria-labelledby="shipment-list-title"><h2 id="shipment-list-title" className="text-xl font-semibold">Shipment history</h2>
      <form action="/admin/shipments" className="mt-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Reference or tracking number<input name="q" defaultValue={q} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary" /></label>
        <label className="grid gap-1 text-sm">Status<select name="status" defaultValue={status} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary"><option value="">All</option>{["preparing", "dispatched", "in-transit", "delivered", "delivery-failed", "returned", "cancelled"].map((value) => <option key={value} value={value}>{value.replaceAll("-", " ")}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Returns<select name="returns" defaultValue={returns} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary"><option value="">All</option><option value="partial">Partial received</option><option value="complete">Fully returned</option></select></label>
        <label className="grid gap-1 text-sm">Updated from<input type="date" name="from" defaultValue={from} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary" /></label>
        <label className="grid gap-1 text-sm">Updated through<input type="date" name="to" defaultValue={to} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary" /></label>
        <label className="grid gap-1 text-sm">Sort<select name="sort" defaultValue={sort} className="min-h-11 rounded-control border border-muted bg-surface px-3 text-primary"><option value="newest">Newest update</option><option value="oldest">Oldest update</option></select></label>
        <button className="min-h-11 rounded-control bg-accent px-5 font-semibold text-canvas">Apply</button>
        <Link href="/admin/shipments" className="inline-flex min-h-11 items-center text-accent underline">Clear</Link>
      </form>
      {!parsed.success ? <StatusPanel title="Invalid shipment filters" error><Link href="/admin/shipments" className="text-accent underline">Reset filters</Link></StatusPanel>
      : list.status === "ready" ? list.data.length ? <ul className="mt-4 space-y-2">{list.data.map((shipment) => <li key={shipment.id}><Link href={`/admin/shipments/${shipment.id}`} className="flex min-h-11 flex-wrap justify-between gap-3 rounded-card border border-interactive bg-surface p-4 hover:bg-raised"><span>{shipment.order?.reference ?? "Order"}</span><span>{shipment.status.replaceAll("-", " ")}</span><span className="text-secondary">{shipment.trackingNumber ?? shipment.method}</span></Link></li>)}</ul> : <p className="mt-4 text-secondary">No shipments match these filters.</p> : <StatusPanel title="Shipment list unavailable" error>Reload to retry.</StatusPanel>}
      {list.status === "ready" && (list.meta?.totalPages ?? 0) > 1 && <nav aria-label="Shipment pages" className="mt-5 flex gap-5">{page > 1 && <Link href={`/admin/shipments?${new URLSearchParams({ ...Object.fromEntries(query), page: String(page - 1) })}`} className="text-accent underline">Previous</Link>}<span>Page {list.meta?.page} of {list.meta?.totalPages}</span>{page < (list.meta?.totalPages ?? 0) && <Link href={`/admin/shipments?${new URLSearchParams({ ...Object.fromEntries(query), page: String(page + 1) })}`} className="text-accent underline">Next</Link>}</nav>}
    </section>
  </AdminWorkspace>;
}
