import type { AdminProductQuery, AdminTaxonomyQuery } from "@sevenco/shared";

export function adminCatalogQuery(query: AdminProductQuery | AdminTaxonomyQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (
      value === undefined ||
      value === "" ||
      (key === "page" && value === 1) ||
      (key === "pageSize" && value === 20) ||
      (key === "sort" && value === "updated")
    )
      continue;
    params.set(key, String(value));
  }
  return params.toString();
}
export function catalogHref(base: string, query: AdminProductQuery | AdminTaxonomyQuery) {
  const search = adminCatalogQuery(query);
  return search ? `${base}?${search}` : base;
}
