import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { objectIdSchema } from "@sevenco/shared";
import { adminLoginPath } from "../../../lib/admin-path";
import { readAdminSession } from "../../../lib/admin-session";
import { getAdminProduct, getCatalogOptions } from "../../../lib/admin-catalog";
import { AdminWorkspace } from "../workspace";
import { AdminUnavailable, adminLink } from "../order-ui";
import { RetryAdmin } from "../retry";
import { StatusPanel } from "../../ui/primitives";
import { ProductForm } from "./product-form";

export async function ProductScreen({ id }: { id?: string }) {
  const target = adminLoginPath(id ? `/admin/products/${id}/edit` : "/admin/products/new");
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  if (id && !objectIdSchema.safeParse(id).success) notFound();
  const [options, product] = await Promise.all([
    getCatalogOptions(),
    id ? getAdminProduct(id) : null,
  ]);
  if (options.status === "signed-out" || product?.status === "signed-out") redirect(target);
  if (product?.status === "missing") notFound();
  return (
    <AdminWorkspace initial={session.session}>
      <Link
        href="/admin/products"
        className="mb-3 inline-flex min-h-11 items-center text-sm text-accent hover:underline"
      >
        Back to products
      </Link>
      <h1 className="mb-6 font-serif text-3xl">{id ? "Edit product" : "New product"}</h1>
      {options.status !== "ready" || (product && product.status !== "ready") ? (
        <StatusPanel title="Couldn’t load the product form" error>
          <RetryAdmin />
        </StatusPanel>
      ) : !options.data.data.brands.some((brand) => brand.status !== "archived") && !product ? (
        <StatusPanel title="Create a brand first">
          <p className="mb-2">
            Products need a brand. Draft brands can be assigned to draft products.
          </p>
          <Link href="/admin/brands" className={adminLink}>
            Manage brands
          </Link>
        </StatusPanel>
      ) : (
        <ProductForm
          initial={product?.data.data}
          options={options.data.data}
          csrfToken={session.session.csrfToken}
        />
      )}
    </AdminWorkspace>
  );
}
