import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable } from "../../../components/admin/order-ui";
import { StatusPanel } from "../../../components/ui/primitives";
import { adminLoginPath } from "../../../lib/admin-path";
import { readAdminSession } from "../../../lib/admin-session";
import { getReconciliation } from "../../../lib/admin-inventory";

export const metadata: Metadata = { title: "Reconciliation", robots: { index: false } };
const link = "inline-flex min-h-11 max-w-full items-center break-all text-accent underline";
export default async function ReconciliationPage() {
  const target = adminLoginPath("/admin/reconciliation");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const result = await getReconciliation();
  if (result.status === "signed-out") redirect(target);
  return <AdminWorkspace initial={session.session}>
    <h1 className="font-serif text-3xl">Reconciliation</h1>
    <p className="mt-3 max-w-3xl text-secondary">Read-only exceptions for staff investigation. Counts cover all matching records; each list shows the first 100. Review physical counts and historical commitments before changing stock through the audited inventory controls.</p>
    {result.status !== "ready" ? <div className="mt-6"><StatusPanel title="Reconciliation unavailable" error><Link href="/admin/reconciliation" className={link}>Try again</Link></StatusPanel></div> : <div className="mt-7 space-y-8">
      <section aria-labelledby="opening-title"><h2 id="opening-title" className="text-xl font-semibold">Opening stock not verified ({result.data.data.awaitingOpening.count})</h2>
        <ul className="mt-3 space-y-2">{result.data.data.awaitingOpening.products.map((row) => <li key={row.id}><Link href={`/admin/inventory/${row.id}`} className={link}>{row.sku} — {row.name}</Link></li>)}</ul>
        {!result.data.data.awaitingOpening.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
      <section aria-labelledby="difference-title"><h2 id="difference-title" className="text-xl font-semibold">Reserved balance discrepancies ({result.data.data.discrepancies.count})</h2>
        <p className="mt-2 text-secondary">Difference is recorded reserved units minus active allocation units. No balance is changed by this view.</p>
        <ul className="mt-3 space-y-2">{result.data.data.discrepancies.products.map((row) => <li key={row.id}><Link href={`/admin/inventory/${row.id}`} className={link}>{row.sku} — {row.name}</Link><span className="ml-2">Recorded {row.reservedUnits}; allocations {row.activeUnits}; difference {row.difference}</span></li>)}</ul>
        {!result.data.data.discrepancies.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
      <section aria-labelledby="invalid-title"><h2 id="invalid-title" className="text-xl font-semibold">Invalid reconciled balances ({result.data.data.invalidBalances.count})</h2>
        <p className="mt-2 text-secondary">A recorded physical or reserved balance is invalid, or reserved units exceed physical units. Investigate source records before any correction.</p>
        <ul className="mt-3 space-y-2">{result.data.data.invalidBalances.products.map((row) => <li key={row.id}><Link href={`/admin/inventory/${row.id}`} className={link}>{row.sku} — {row.name}</Link></li>)}</ul>
        {!result.data.data.invalidBalances.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
      <section aria-labelledby="orphan-title"><h2 id="orphan-title" className="text-xl font-semibold">Orphaned active allocations ({result.data.data.orphanedAllocations.count})</h2>
        <p className="mt-2 text-secondary">These active allocations refer to a missing product or order. No allocation is changed by this view.</p>
        <ul className="mt-3 space-y-2">{result.data.data.orphanedAllocations.allocations.map((row) => <li key={row.id}>Allocation {row.id}: {row.quantity} units · product {row.productId} · order {row.orderId}</li>)}</ul>
        {!result.data.data.orphanedAllocations.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
      <section aria-labelledby="duplicate-title"><h2 id="duplicate-title" className="text-xl font-semibold">Duplicate product and order allocations ({result.data.data.duplicateAllocations.count})</h2>
        <ul className="mt-3 space-y-2">{result.data.data.duplicateAllocations.groups.map((row) => <li key={`${row.productId}-${row.orderId}`}>{row.count} allocations · product {row.productId} · order {row.orderId}</li>)}</ul>
        {!result.data.data.duplicateAllocations.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
      <section aria-labelledby="legacy-title"><h2 id="legacy-title" className="text-xl font-semibold">Open legacy commitments ({result.data.data.legacyCommitments.count})</h2>
        <p className="mt-2 text-secondary">These orders have no managed allocation. Review each order and its real stock commitment manually.</p>
        <ul className="mt-3 space-y-2">{result.data.data.legacyCommitments.orders.map((row) => <li key={row.id}><Link href={`/admin/orders/${row.id}`} className={link}>{row.reference}</Link><span className="ml-2">{row.status} · {new Date(row.submittedAt).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</span></li>)}</ul>
        {!result.data.data.legacyCommitments.count && <p className="mt-2 text-secondary">None.</p>}
      </section>
    </div>}
  </AdminWorkspace>;
}
