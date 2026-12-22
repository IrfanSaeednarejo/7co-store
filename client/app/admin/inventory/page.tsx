import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InventoryQuerySchema } from "@sevenco/shared";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable } from "../../../components/admin/order-ui";
import { StatusPanel } from "../../../components/ui/primitives";
import { getCatalogOptions } from "../../../lib/admin-catalog";
import { getInventoryList, getInventorySummary } from "../../../lib/admin-inventory";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath } from "../../../lib/admin-path";

export const metadata: Metadata = { title: "Inventory", robots: { index: false } };
const select = "min-h-11 rounded-control border border-muted bg-surface px-3 text-primary";
export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const target = adminLoginPath("/admin/inventory");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const parsed = InventoryQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : InventoryQuerySchema.parse({});
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  if (query.status) params.set("status", query.status);
  params.set("sort", query.sort);
  params.set("page", String(query.page));
  params.set("pageSize", String(query.pageSize));
  const [list, summary, options] = await Promise.all([
    getInventoryList(params.toString()),
    getInventorySummary(),
    getCatalogOptions(),
  ]);
  if (list.status === "signed-out") redirect(target);
  const href = (page: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    return `/admin/inventory?${next}`;
  };
  return (
    <AdminWorkspace initial={session.session}>
      <h1 className="mb-4 font-serif text-3xl">Inventory</h1>
      <p className="mb-5 text-sm text-secondary">
        Physical and reserved values are units. Product counts are labelled separately. Low stock
        means 1 to {summary.status === "ready" ? summary.data.data.lowStockThreshold : 3} available
        units.
      </p>
      {summary.status === "ready" ? (
        <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(
            [
              ["Catalog SKUs", summary.data.data.totalSkus],
              ["Physical units", summary.data.data.physicalUnits],
              ["Reserved units", summary.data.data.reservedUnits],
              ["Available units", summary.data.data.availableUnits],
              ["Low-stock products", summary.data.data.lowStockProducts],
              ["Out-of-stock products", summary.data.data.outOfStockProducts],
              ["Awaiting reconciliation", summary.data.data.awaitingReconciliation],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-card border border-interactive bg-surface p-4">
              <dt className="text-sm text-secondary">{label}</dt>
              <dd className="mt-1 text-xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <StatusPanel title="Inventory summary unavailable" error />
      )}
      <form action="/admin/inventory" method="get" className="mb-5 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Product or SKU{" "}
          <input name="q" defaultValue={query.q} className={`${select} block w-56`} />
        </label>
        <label className="text-sm">
          Status{" "}
          <select name="status" defaultValue={query.status ?? ""} className={`${select} block`}>
            <option value="">All</option>
            <option value="awaiting-reconciliation">Awaiting reconciliation</option>
            <option value="in-stock">In stock</option>
            <option value="low-stock">Low stock</option>
            <option value="out-of-stock">Out of stock</option>
          </select>
        </label>
        <label className="text-sm">
          Category{" "}
          <select name="category" defaultValue={query.category ?? ""} className={`${select} block`}>
            <option value="">All</option>
            {options.status === "ready" &&
              options.data.data.categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <label className="text-sm">
          Sort{" "}
          <select name="sort" defaultValue={query.sort} className={`${select} block`}>
            <option value="name">Name</option>
            <option value="sku">SKU</option>
            <option value="available-asc">Available: low first</option>
            <option value="available-desc">Available: high first</option>
            <option value="adjusted">Last adjustment</option>
          </select>
        </label>
        <button className="min-h-11 rounded-control bg-accent px-4 text-canvas">Apply</button>
        <Link
          href="/admin/inventory"
          className="inline-flex min-h-11 items-center text-accent underline"
        >
          Clear
        </Link>
      </form>
      {!parsed.success ? (
        <StatusPanel title="Invalid inventory filters" error>
          <Link href="/admin/inventory">Reset filters</Link>
        </StatusPanel>
      ) : list.status !== "ready" ? (
        <StatusPanel title="Inventory records unavailable" error>
          <Link href={href(query.page)}>Retry</Link>
        </StatusPanel>
      ) : !list.data.data.length ? (
        <StatusPanel title="No matching inventory records">
          <Link href="/admin/inventory">Clear filters</Link>
        </StatusPanel>
      ) : (
        <>
          <p role="status" className="mb-3 text-sm text-secondary">
            {list.data.meta.totalItems} products
          </p>
          <div className="overflow-x-auto rounded-card border border-interactive">
            <table className="w-full min-w-[800px] text-left text-sm">
              <caption className="sr-only">Product inventory</caption>
              <thead className="bg-raised">
                <tr>
                  {[
                    "Product",
                    "SKU",
                    "Category",
                    "Physical",
                    "Reserved",
                    "Available",
                    "Status",
                    "Last adjustment",
                    "Action",
                  ].map((h) => (
                    <th scope="col" key={h} className="p-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((row) => (
                  <tr key={row.id} className="border-t border-interactive">
                    <th scope="row" className="p-3 font-medium">
                      <span className="flex items-center gap-2">
                        {row.image && (
                          <Image
                            src={row.image}
                            alt=""
                            width={40}
                            height={40}
                            className="size-10 rounded-control object-cover"
                          />
                        )}
                        {row.name}
                      </span>
                    </th>
                    <td className="p-3">{row.sku}</td>
                    <td className="p-3">{row.category ?? "—"}</td>
                    <td className="p-3 tabular-nums">{row.reconciled ? row.physicalStock : "—"}</td>
                    <td className="p-3 tabular-nums">{row.reconciled ? row.reservedStock : "—"}</td>
                    <td className="p-3 tabular-nums">
                      {row.reconciled ? row.availableStock : "—"}
                    </td>
                    <td className="p-3">{row.status.replaceAll("-", " ")}</td>
                    <td className="p-3">
                      {row.lastAdjustmentAt
                        ? new Date(row.lastAdjustmentAt).toLocaleDateString("en-PK")
                        : "—"}
                    </td>
                    <td className="p-3">
                      <Link href={`/admin/inventory/${row.id}`} className="text-accent underline">
                        {row.reconciled ? "View / adjust" : "Verify opening"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav aria-label="Inventory pages" className="mt-5 flex gap-4">
            {list.data.meta.page > 1 && (
              <Link href={href(list.data.meta.page - 1)} className="text-accent underline">
                Previous
              </Link>
            )}
            <span>
              Page {list.data.meta.page} of {list.data.meta.totalPages}
            </span>
            {list.data.meta.page < list.data.meta.totalPages && (
              <Link href={href(list.data.meta.page + 1)} className="text-accent underline">
                Next
              </Link>
            )}
          </nav>
        </>
      )}
    </AdminWorkspace>
  );
}
