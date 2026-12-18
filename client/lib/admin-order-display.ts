import type { AdminOrdersQuery } from "@sevenco/shared";

const date = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi",
  dateStyle: "medium",
  timeStyle: "short",
});
export function adminDate(value: string) {
  return `${date.format(new Date(value))} PKT`;
}

export function adminOrdersParams(query: AdminOrdersQuery) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.page !== 1) params.set("page", String(query.page));
  if (query.pageSize !== 20) params.set("pageSize", String(query.pageSize));
  if (query.sort !== "newest") params.set("sort", query.sort);
  return params.toString();
}
export function adminOrdersHref(query: AdminOrdersQuery) {
  const params = adminOrdersParams(query);
  return params ? `/admin/orders?${params}` : "/admin/orders";
}
