import Link from "next/link";
import type { AdminProductQuery, AdminTaxonomyQuery } from "@sevenco/shared";
import { adminLink } from "../order-ui";
import { catalogHref } from "./query";

export function CatalogPagination({
  base,
  query,
  meta,
}: {
  base: string;
  query: AdminProductQuery | AdminTaxonomyQuery;
  meta: { page: number; totalPages: number };
}) {
  if (meta.totalPages <= 1) return null;
  return (
    <nav aria-label="Catalog pagination" className="mt-5 flex flex-wrap items-center gap-3 text-sm">
      {meta.page > 1 && (
        <Link className={adminLink} href={catalogHref(base, { ...query, page: meta.page - 1 })}>
          Previous
        </Link>
      )}
      <span>
        Page {meta.page} of {meta.totalPages}
      </span>
      {meta.page < meta.totalPages && (
        <Link className={adminLink} href={catalogHref(base, { ...query, page: meta.page + 1 })}>
          Next
        </Link>
      )}
    </nav>
  );
}
