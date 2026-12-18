"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";
import {
  AdminOrdersQuerySchema,
  orderStatusLabels,
  OrderStatusSchema,
  type AdminOrdersQuery,
} from "@sevenco/shared";
import { adminOrdersHref } from "../../../lib/admin-order-display";
import { Button } from "../../../components/ui/primitives";
import { Dialog } from "../../../components/ui/dialog";
import { TextField } from "../../../components/ui/text-field";
import { adminLink } from "../../../components/admin/order-ui";

function FilterForm({
  query,
  apply,
  searchOnly = false,
}: {
  query: AdminOrdersQuery;
  apply: (query: AdminOrdersQuery) => void;
  searchOnly?: boolean;
}) {
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim() || undefined;
    const updated = searchOnly
      ? { ...query, q: value("q") }
      : {
          ...query,
          status: value("status"),
          from: value("from"),
          to: value("to"),
          sort: value("sort"),
        };
    const parsed = AdminOrdersQuerySchema.safeParse({
      ...updated,
      page: "1",
      pageSize: String(query.pageSize),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your filters.");
      return;
    }
    setError("");
    const dialog = event.currentTarget.closest("dialog");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (dialog) dialog.close();
    else if (submitter instanceof HTMLElement) submitter.focus({ preventScroll: true });
    apply(parsed.data);
  }

  return (
    <form onSubmit={submit} method="post" className="space-y-3">
      {searchOnly ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <TextField
              key={query.q ?? ""}
              name="q"
              label="Order reference"
              placeholder="SV-…"
              maxLength={35}
              defaultValue={query.q}
            />
          </div>
          <Button type="submit">Search</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
          <Select key={query.status ?? ""} label="Status" name="status" value={query.status ?? ""}>
            <option value="">All statuses</option>
            {OrderStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {orderStatusLabels[status]}
              </option>
            ))}
          </Select>
          <TextField
            key={`from:${query.from}`}
            name="from"
            label="From date (PKT)"
            type="date"
            defaultValue={query.from}
          />
          <TextField
            key={`to:${query.to}`}
            name="to"
            label="To date (PKT)"
            type="date"
            defaultValue={query.to}
          />
          <Select key={query.sort} label="Sort by" name="sort" value={query.sort}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
          <Button type="submit">Apply filters</Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </form>
  );
}

function Select({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-2 text-sm font-medium">
      <label htmlFor={id} className="block">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        className="min-h-11 w-full rounded-control border border-muted bg-surface px-3"
      >
        {children}
      </select>
    </div>
  );
}

export function OrderFilters({ query }: { query: AdminOrdersQuery }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const apply = (next: AdminOrdersQuery) =>
    start(() => router.push(adminOrdersHref(next), { scroll: false }));
  const active = [
    { key: "q", label: query.q ? `Reference ${query.q}` : null },
    { key: "status", label: query.status ? orderStatusLabels[query.status] : null },
    { key: "from", label: query.from ? `From ${query.from}` : null },
    { key: "to", label: query.to ? `Through ${query.to}` : null },
  ] as const;

  return (
    <div className="mb-6 space-y-4">
      <div className="lg:max-w-lg">
        <FilterForm query={query} apply={apply} searchOnly />
      </div>
      <div className="lg:hidden">
        <Dialog title="Filter orders" trigger="Filters" placement="end">
          <FilterForm query={query} apply={apply} />
        </Dialog>
      </div>
      <div className="hidden lg:block">
        <FilterForm query={query} apply={apply} />
      </div>
      {active.some(({ label }) => label) && (
        <ul className="flex flex-wrap gap-2" aria-label="Applied order filters">
          {active.map(
            ({ key, label }) =>
              label && (
                <li key={key}>
                  <Link
                    className={adminLink}
                    href={adminOrdersHref({ ...query, [key]: undefined, page: 1 })}
                  >
                    <span className="sr-only">Remove filter: </span>
                    {label}
                    <span aria-hidden="true" className="ml-2">
                      ×
                    </span>
                  </Link>
                </li>
              ),
          )}
          <li>
            <Link href="/admin/orders" className={adminLink}>
              Clear filters
            </Link>
          </li>
        </ul>
      )}
      {pending && (
        <p role="status" className="text-sm text-secondary">
          Updating orders…
        </p>
      )}
    </div>
  );
}
