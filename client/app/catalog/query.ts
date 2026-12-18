import type { CatalogQuery } from "@sevenco/shared";

export function catalogParams(query: CatalogQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (
      value === undefined ||
      value === "" ||
      (key === "sort" && value === "featured") ||
      (key === "page" && value === 1) ||
      (key === "pageSize" && value === 12)
    )
      continue;
    params.set(key, String(value));
  }
  return params;
}

export function catalogHref(query: CatalogQuery) {
  const search = catalogParams(query).toString();
  return search ? `/catalog?${search}` : "/catalog";
}

export function rupees(paisa: number) {
  return `${Math.floor(paisa / 100)}.${String(paisa % 100).padStart(2, "0")}`;
}

export function toPaisa(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value) || value.length > 18) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const paisa = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return Number.isSafeInteger(paisa) ? paisa : undefined;
}
