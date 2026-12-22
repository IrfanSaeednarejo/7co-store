import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminWorkspace } from "../../../../components/admin/workspace";
import { AdminUnavailable } from "../../../../components/admin/order-ui";
import { StatusPanel } from "../../../../components/ui/primitives";
import { readAdminSession } from "../../../../lib/admin-session";
import { adminLoginPath } from "../../../../lib/admin-path";
import {
  getInventoryHistory,
  getInventoryRecord,
  getInventoryReservations,
} from "../../../../lib/admin-inventory";
import { InventoryControls } from "./inventory-controls";

export const metadata: Metadata = { title: "Inventory record", robots: { index: false } };
export default async function InventoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ historyPage?: string }>;
}) {
  const { id } = await params;
  const requestedPage = Number((await searchParams).historyPage ?? 1);
  const historyPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const destination = `/admin/inventory/${id}`;
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(adminLoginPath(destination));
  if (session.status !== "ready")
    return <AdminUnavailable destination={adminLoginPath(destination)} />;
  const [record, history, reservations] = await Promise.all([
    getInventoryRecord(id),
    getInventoryHistory(id, historyPage),
    getInventoryReservations(id),
  ]);
  if (record.status === "signed-out") redirect(adminLoginPath(destination));
  if (record.status === "missing") notFound();
  return (
    <AdminWorkspace initial={session.session}>
      <Link href="/admin/inventory" className="text-accent underline">
        Back to inventory
      </Link>
      {record.status !== "ready" ? (
        <StatusPanel title="Inventory record unavailable" error>
          <Link href={destination}>Retry</Link>
        </StatusPanel>
      ) : (
        <InventoryControls
          initial={record.data.data}
          initialHistory={history.status === "ready" ? history.data.data : []}
          historyPage={historyPage}
          historyPages={history.status === "ready" ? history.data.meta.totalPages : 0}
          historyError={history.status !== "ready"}
          initialReservations={reservations.status === "ready" ? reservations.data.data : []}
          reservationError={reservations.status !== "ready"}
          balanceMatchesAllocations={
            reservations.status === "ready"
              ? reservations.data.meta.balanceMatchesAllocations
              : null
          }
          csrfToken={session.session.csrfToken}
        />
      )}
    </AdminWorkspace>
  );
}
