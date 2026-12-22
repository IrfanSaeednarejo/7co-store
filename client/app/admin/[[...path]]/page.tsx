import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { StatusPanel } from "../../../components/ui/primitives";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath, adminReturnPath } from "../../../lib/admin-path";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable } from "../../../components/admin/order-ui";
import { RetryAdmin } from "../../../components/admin/retry";
import { getAdminDashboard } from "../../../lib/admin-orders";
import { getInventorySummary } from "../../../lib/admin-inventory";
import { OrderStatusSchema, orderStatusLabels } from "@sevenco/shared";

export const metadata: Metadata = { title: "Staff workspace" };

export default async function ProtectedAdmin({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const destination = adminReturnPath(path?.length ? `/admin/${path.join("/")}` : "/admin");
  const current = await readAdminSession();
  if (current.status === "signed-out") redirect(adminLoginPath(destination));
  if (current.status === "unavailable")
    return <AdminUnavailable destination={adminLoginPath(destination)} />;
  if (path?.length) notFound();
  const [dashboard, inventory] = await Promise.all([getAdminDashboard(), getInventorySummary()]);
  if (dashboard.status === "signed-out") redirect(adminLoginPath(destination));
  return (
    <AdminWorkspace initial={current.session}>
      <h1 className="mb-6 font-serif text-3xl">Staff workspace</h1>
      <section aria-labelledby="order-workload">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="order-workload" className="text-lg font-semibold">
            Order requests
          </h2>
          <Link
            className="inline-flex min-h-11 items-center text-sm text-accent hover:underline"
            href="/admin/orders"
          >
            View all orders
          </Link>
        </div>
        {dashboard.status === "ready" ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {OrderStatusSchema.options.map((status) => (
              <li key={status}>
                <Link
                  href={`/admin/orders?status=${status}`}
                  className="block rounded-card border border-interactive bg-surface p-4 hover:bg-raised"
                >
                  <span className="block text-sm text-secondary">{orderStatusLabels[status]}</span>
                  <span className="mt-2 block text-xl tabular-nums">
                    {dashboard.data.data[status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <StatusPanel title="Order counts couldn’t load" error>
            <RetryAdmin />
          </StatusPanel>
        )}
      </section>
      <section aria-labelledby="inventory-workload" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <h2 id="inventory-workload" className="text-lg font-semibold">
            Inventory
          </h2>
          <Link href="/admin/inventory" className="text-accent underline">
            Manage inventory
          </Link>
        </div>
        {inventory.status === "ready" ? (
          <ul className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["Low stock products", inventory.data.data.lowStockProducts, "low-stock"],
                ["Out of stock products", inventory.data.data.outOfStockProducts, "out-of-stock"],
                [
                  "Awaiting reconciliation",
                  inventory.data.data.awaitingReconciliation,
                  "awaiting-reconciliation",
                ],
              ] as const
            ).map(([label, count, status]) => (
              <li key={status}>
                <Link
                  href={`/admin/inventory?status=${status}`}
                  className="block rounded-card border border-interactive bg-surface p-4"
                >
                  <span className="block text-sm text-secondary">{label}</span>
                  <span className="block text-xl tabular-nums">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <StatusPanel title="Inventory indicators couldn’t load" error>
            <RetryAdmin />
          </StatusPanel>
        )}
      </section>
    </AdminWorkspace>
  );
}
