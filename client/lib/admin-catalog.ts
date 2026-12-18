import {
  AdminCatalogOptionsSchema,
  AdminProductResponseSchema,
  AdminProductsResponseSchema,
  AdminTaxonomiesResponseSchema,
  type AdminProductQuery,
  type AdminTaxonomyQuery,
} from "@sevenco/shared";
import { adminRead } from "./admin-orders";
import { adminCatalogQuery } from "../components/admin/catalog/query";

export type TaxonomyKind = "categories" | "brands";
export const getCatalogOptions = () => adminRead("catalog/options", AdminCatalogOptionsSchema);
export const getAdminProducts = (query: AdminProductQuery) =>
  adminRead(`products?${adminCatalogQuery(query)}`, AdminProductsResponseSchema);
export const getAdminProduct = (id: string) =>
  adminRead(`products/${encodeURIComponent(id)}`, AdminProductResponseSchema);
export const getTaxonomy = (kind: TaxonomyKind, query: AdminTaxonomyQuery) =>
  adminRead(`${kind}?${adminCatalogQuery(query)}`, AdminTaxonomiesResponseSchema);
