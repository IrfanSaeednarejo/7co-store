import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ReportQuerySchema, ReportResponseSchema } from "@sevenco/shared";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable } from "../../../components/admin/order-ui";
import { Price, StatusPanel } from "../../../components/ui/primitives";
import { adminLoginPath } from "../../../lib/admin-path";
import { readAdminSession } from "../../../lib/admin-session";
import { adminRead } from "../../../lib/admin-orders";

export const metadata: Metadata = { title: "Operational report", robots: { index: false } };
export default async function ReportingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const target = adminLoginPath("/admin/reporting");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const parsed = ReportQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : {};
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const report = parsed.success ? await adminRead(`reporting?${params}`, ReportResponseSchema) : null;
  if (report?.status === "signed-out") redirect(target);
  const data = report?.status === "ready" ? report.data.data : null;
  const counts = data ? [
    ["Accepted requests", data.accepted], ["First reviews", data.reviewed], ["Confirmations", data.confirmed],
    ["Cancellations", data.cancelled], ["Dispatched shipments", data.dispatched],
    ["Delivered shipments", data.delivered], ["Failed deliveries", data.failed],
    ["Returned units", data.returnedUnits], ["Sellable returned units", data.sellableReturnedUnits],
    ["Active reservations (current)", data.activeReservationCount], ["Reserved units (current)", data.activeReservedUnits],
  ] as const : [];
  return <AdminWorkspace initial={session.session}>
    <h1 className="font-serif text-3xl">Operational report</h1>
    <p className="mt-3 max-w-3xl text-secondary">Dates use Pakistan calendar days. Request counts and order values use acceptance time; review and cancellation counts use status event time; shipment and return counts use their recorded event time. Active reservations are a current snapshot. Order values are requests, not collected revenue.</p>
    <form action="/admin/reporting" method="get" className="mt-6 flex flex-wrap items-end gap-3">
      <label className="text-sm">From <input type="date" name="from" defaultValue={query.from ?? ""} className="mt-1 block min-h-11 rounded-control border border-muted bg-surface px-3" /></label>
      <label className="text-sm">Through <input type="date" name="to" defaultValue={query.to ?? ""} className="mt-1 block min-h-11 rounded-control border border-muted bg-surface px-3" /></label>
      <button type="submit" className="min-h-11 rounded-control bg-accent px-4 text-canvas">Apply dates</button>
      <Link href="/admin/reporting" className="inline-flex min-h-11 items-center text-accent underline">Clear</Link>
    </form>
    {!parsed.success ? <div className="mt-6"><StatusPanel title="Invalid report dates" error>Use an end date on or after the start date.</StatusPanel></div>
      : !data ? <div className="mt-6"><StatusPanel title="Report unavailable" error><Link href={`/admin/reporting?${params}`} className="text-accent underline">Try again</Link></StatusPanel></div>
      : <><dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{counts.map(([label, value]) => <div key={label} className="rounded-card border border-interactive bg-surface p-4"><dt className="text-sm text-secondary">{label}</dt><dd className="mt-1 text-xl tabular-nums">{value}</dd></div>)}</dl>
      <h2 className="mt-8 text-xl font-semibold">Accepted order values</h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-card border border-interactive bg-surface p-4"><dt>Merchandise requests</dt><dd className="mt-1 break-all text-xl"><Price paisa={data.acceptedMerchandisePaisa} /></dd></div>
        <div className="rounded-card border border-interactive bg-surface p-4"><dt>Recorded delivery charges</dt><dd className="mt-1 break-all text-xl"><Price paisa={data.recordedDeliveryPaisa} /></dd></div>
        <div className="rounded-card border border-interactive bg-surface p-4"><dt>Currently fulfilled request value</dt><dd className="mt-1 break-all text-xl"><Price paisa={data.fulfilledOrderValuePaisa} /></dd></div>
      </dl><p className="mt-3 text-sm text-secondary">{data.unknownDeliveryCount} accepted requests have no recorded delivery charge. Their historical delivery amount is unknown and excluded from the delivery sum.</p></>}
  </AdminWorkspace>;
}
