import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  AdminOrdersQuerySchema,
  type AdminOrdersQuery,
  type AdminOrdersResponse,
} from "@sevenco/shared";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath } from "../../../lib/admin-path";
import { getAdminOrders } from "../../../lib/admin-orders";
import { adminDate, adminOrdersHref, adminOrdersParams } from "../../../lib/admin-order-display";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable, adminLink, OrderStatus } from "../../../components/admin/order-ui";
import { RetryAdmin } from "../../../components/admin/retry";
import { Price, StatusPanel } from "../../../components/ui/primitives";
import { OrderFilters } from "./filters";

export const metadata: Metadata = { title: "Order requests" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const target = adminLoginPath("/admin/orders");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const parsed = AdminOrdersQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : AdminOrdersQuerySchema.parse({});
  return (
    <AdminWorkspace initial={session.session}>
      <h1 className="mb-6 font-serif text-3xl sm:text-4xl">Order requests</h1>
      <OrderFilters query={query} />
      {!parsed.success ? (
        <StatusPanel title="Some filters were invalid" error>
          <Link className={adminLink} href="/admin/orders">
            Reset filters
          </Link>
        </StatusPanel>
      ) : (
        <Suspense
          key={adminOrdersParams(query)}
          fallback={
            <div aria-busy="true">
              <p role="status" className="mb-3 text-sm text-secondary">
                Loading order requests…
              </p>
              <div className="space-y-3" aria-hidden="true">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-16 rounded-card bg-surface" />
                ))}
              </div>
            </div>
          }
        >
          <OrderResultsData query={query} />
        </Suspense>
      )}
    </AdminWorkspace>
  );
}

async function OrderResultsData({ query }: { query: AdminOrdersQuery }) {
  const result = await getAdminOrders(adminOrdersParams(query));
  if (result.status === "signed-out") redirect(adminLoginPath("/admin/orders"));
  if (result.status !== "ready")
    return (
      <StatusPanel title="Order requests couldn’t load" error>
        <RetryAdmin />
      </StatusPanel>
    );
  return <OrderResults result={result.data} query={query} />;
}

function OrderResults({ result, query }: { result: AdminOrdersResponse; query: AdminOrdersQuery }) {
  const { page, totalItems, totalPages } = result.meta;
  if (!totalItems) {
    const filtered = query.q || query.status || query.from || query.to;
    return (
      <StatusPanel title={filtered ? "No matching order requests" : "No order requests yet"}>
        {filtered && (
          <Link className={adminLink} href="/admin/orders">
            Clear filters
          </Link>
        )}
      </StatusPanel>
    );
  }
  return (
    <section aria-label="Order results">
      <p role="status" className="mb-3 text-sm text-secondary">
        {totalItems} {totalItems === 1 ? "request" : "requests"}
      </p>
      <div className="hidden overflow-x-auto rounded-card border border-interactive lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Order requests, newest or oldest first by submission time
          </caption>
          <thead className="bg-surface text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3">
                Reference
              </th>
              <th
                scope="col"
                aria-sort={query.sort === "newest" ? "descending" : "ascending"}
                className="px-4"
              >
                <Link
                  href={adminOrdersHref({
                    ...query,
                    sort: query.sort === "newest" ? "oldest" : "newest",
                    page: 1,
                  })}
                  className="inline-flex min-h-11 items-center gap-2 hover:underline"
                >
                  Submitted <span aria-hidden="true">{query.sort === "newest" ? "↓" : "↑"}</span>
                </Link>
              </th>
              <th scope="col" className="px-4">
                Customer
              </th>
              <th scope="col" className="px-4">
                Status
              </th>
              <th scope="col" className="px-4">
                Lines
              </th>
              <th scope="col" className="px-4 text-right">
                Order total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-interactive">
            {result.data.map((order) => (
              <tr key={order.id} className="hover:bg-surface">
                <th scope="row" className="px-4 font-medium">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="inline-flex min-h-11 items-center break-all text-accent underline-offset-4 hover:underline"
                  >
                    {order.reference}
                  </Link>
                </th>
                <td className="whitespace-nowrap px-4">
                  {adminDate(order.submittedAt)}
                  {order.pendingAgeMinutes !== null && (
                    <span className="block text-xs text-secondary">
                      Open {order.pendingAgeMinutes} min
                    </span>
                  )}
                </td>
                <td className="px-4 [overflow-wrap:anywhere]">{order.customerName}</td>
                <td className="px-4">
                  <OrderStatus status={order.status} />
                </td>
                <td className="px-4 tabular-nums">{order.itemCount}</td>
                <td className="whitespace-nowrap px-4 text-right">
                  <Price paisa={order.totalPaisa} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 lg:hidden">
        {result.data.map((order) => (
          <li key={order.id} className="rounded-card border border-interactive bg-surface p-4">
            <div className="flex flex-wrap items-center gap-x-3">
              <Link
                href={`/admin/orders/${order.id}`}
                className="inline-flex min-h-11 items-center break-all text-sm font-medium text-accent hover:underline"
              >
                {order.reference}
              </Link>
              <OrderStatus status={order.status} />
            </div>
            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="text-secondary">Customer</dt>
              <dd className="[overflow-wrap:anywhere]">{order.customerName}</dd>
              <dt className="text-secondary">Submitted</dt>
              <dd>{adminDate(order.submittedAt)}</dd>
              <dt className="text-secondary">Lines</dt>
              <dd>{order.itemCount}</dd>
              <dt className="text-secondary">Order total</dt>
              <dd>
                <Price paisa={order.totalPaisa} />
              </dd>
            </dl>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <nav
          aria-label="Order pagination"
          className="mt-6 flex flex-wrap items-center gap-3 text-sm"
        >
          {page > 1 && (
            <Link className={adminLink} href={adminOrdersHref({ ...query, page: page - 1 })}>
              Previous
            </Link>
          )}
          <span>
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link className={adminLink} href={adminOrdersHref({ ...query, page: page + 1 })}>
              Next
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
