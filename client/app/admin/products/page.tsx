import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AdminProductQuerySchema } from "@sevenco/shared";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath } from "../../../lib/admin-path";
import { getAdminProducts, getCatalogOptions } from "../../../lib/admin-catalog";
import { adminDate } from "../../../lib/admin-order-display";
import { AdminWorkspace } from "../../../components/admin/workspace";
import { AdminUnavailable, adminLink } from "../../../components/admin/order-ui";
import { RetryAdmin } from "../../../components/admin/retry";
import { CatalogFilters } from "../../../components/admin/catalog/filters";
import { CatalogPagination } from "../../../components/admin/catalog/pagination";
import { PublicationStatus } from "../../../components/admin/catalog/status";
import { ArchiveRecord } from "../../../components/admin/catalog/archive";
import { actionClass, Price, StatusPanel } from "../../../components/ui/primitives";

export const metadata: Metadata = { title: "Manage products" };
const base = "/admin/products";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const target = adminLoginPath(base);
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const parsed = AdminProductQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : AdminProductQuerySchema.parse({});
  const [products, options] = await Promise.all([
    parsed.success ? getAdminProducts(query) : null,
    getCatalogOptions(),
  ]);
  if (products?.status === "signed-out" || options.status === "signed-out") redirect(target);
  const csrfToken = session.session.csrfToken;
  const brands = options.status === "ready" ? options.data.data.brands : [];
  const categories = options.status === "ready" ? options.data.data.categories : [];
  const filtered = Boolean(query.q || query.status || query.brand || query.category);

  return (
    <AdminWorkspace initial={session.session}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl">Products</h1>
        <Link
          href="/admin/products/new"
          className={`${actionClass} bg-accent text-canvas hover:bg-accent-hover`}
        >
          New product
        </Link>
      </div>
      <CatalogFilters base={base} query={query} options={{ brands, categories }} />
      {!parsed.success ? (
        <StatusPanel title="Some filters were invalid" error>
          <Link className={adminLink} href={base}>
            Reset filters
          </Link>
        </StatusPanel>
      ) : products?.status !== "ready" || options.status !== "ready" ? (
        <StatusPanel title="Couldn’t load the product catalog" error>
          <RetryAdmin />
        </StatusPanel>
      ) : !products.data.data.length ? (
        <StatusPanel title={filtered ? "No matching products" : "No products yet"}>
          <Link className={adminLink} href={filtered ? base : "/admin/products/new"}>
            {filtered ? "Clear filters" : "Create product"}
          </Link>
        </StatusPanel>
      ) : (
        <>
          <p role="status" className="mb-3 text-sm text-secondary">
            {products.data.meta.totalItems}{" "}
            {products.data.meta.totalItems === 1 ? "product" : "products"}
          </p>
          <ul
            aria-label="Products"
            className="space-y-3 md:space-y-0 md:divide-y md:divide-interactive md:rounded-card md:border md:border-interactive"
          >
            {products.data.data.map((product) => (
              <li
                key={product.id}
                className="grid min-w-0 items-center gap-3 rounded-card border border-interactive bg-surface p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {product.image && (
                    <Image
                      src={product.image.secureUrl}
                      width={56}
                      height={56}
                      sizes="56px"
                      alt={product.image.alt}
                      className="size-14 shrink-0 rounded-control bg-raised object-cover"
                    />
                  )}
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <Link
                      href={`${base}/${product.id}/edit`}
                      className="font-medium text-accent underline-offset-4 hover:underline"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-1 text-sm text-secondary">
                      {product.sku} ·{" "}
                      {brands.find((brand) => brand.id === product.brandId)?.name ??
                        "Brand unavailable"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <Price paisa={product.pricePaisa} />
                  <PublicationStatus status={product.status} />
                </div>
                <p className="text-sm text-secondary">
                  <span className="block">Updated</span>
                  <time dateTime={product.updatedAt}>{adminDate(product.updatedAt)}</time>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`${base}/${product.id}/edit`}
                    className={adminLink}
                    aria-label={`Edit ${product.name}`}
                  >
                    Edit
                  </Link>
                  {product.status !== "archived" && (
                    <ArchiveRecord kind="products" {...product} csrfToken={csrfToken} />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <CatalogPagination base={base} query={query} meta={products.data.meta} />
        </>
      )}
    </AdminWorkspace>
  );
}
