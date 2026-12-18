"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AdminProductQuerySchema,
  AdminTaxonomyQuerySchema,
  CatalogStatusSchema,
  catalogStatusLabels,
  type AdminProductQuery,
  type AdminTaxonomyQuery,
} from "@sevenco/shared";
import { Button } from "../../ui/primitives";
import { TextField } from "../../ui/text-field";
import { adminLink } from "../order-ui";
import { catalogHref } from "./query";

type Option = { id: string; name: string };
export const selectClass =
  "min-h-11 w-full rounded-control border border-muted bg-surface px-3 text-primary";

export function CatalogSelect({
  name,
  label,
  value,
  children,
  required,
  disabled,
}: {
  name: string;
  label: string;
  value?: string;
  children: ReactNode;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-2 text-sm font-medium">
      <label htmlFor={id} className="block">
        {label}
        {required && " (required)"}
      </label>
      <select
        id={id}
        name={name}
        className={selectClass}
        defaultValue={value ?? ""}
        required={required}
        disabled={disabled}
      >
        {children}
      </select>
    </div>
  );
}
export function CatalogFilters({
  base,
  query,
  options,
}: {
  base: string;
  query: AdminTaxonomyQuery | AdminProductQuery;
  options?: { brands: Option[]; categories: Option[] };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const product = query as AdminProductQuery;
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const read = (field: string) => String(fields.get(field) ?? "").trim() || undefined;
    const input = {
      q: read("q"),
      status: read("status"),
      page: "1",
      pageSize: String(query.pageSize),
    };
    const parsed = options
      ? AdminProductQuerySchema.safeParse({
          ...input,
          brand: read("brand"),
          category: read("category"),
          sort: read("sort"),
        })
      : AdminTaxonomyQuerySchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the filters.");
      return;
    }
    setError("");
    start(() => router.push(catalogHref(base, parsed.data), { scroll: false }));
  }
  return (
    <form method="post" onSubmit={apply} className="mb-6 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:flex xl:items-end">
        <div className="min-w-0 xl:flex-1">
          <TextField
            key={query.q}
            name="q"
            type="search"
            label={options ? "Search by name or SKU" : "Search by name or slug"}
            maxLength={80}
            defaultValue={query.q}
          />
        </div>
        <CatalogSelect
          key={query.status ?? "all"}
          name="status"
          label="Status"
          value={query.status}
        >
          <option value="">All statuses</option>
          {CatalogStatusSchema.options.map((status) => (
            <option key={status} value={status}>
              {catalogStatusLabels[status]}
            </option>
          ))}
        </CatalogSelect>
        {options && (
          <>
            <CatalogSelect
              key={`brand-${product.brand}`}
              name="brand"
              label="Brand"
              value={product.brand}
            >
              <option value="">All brands</option>
              {options.brands.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </CatalogSelect>
            <CatalogSelect
              key={`category-${product.category}`}
              name="category"
              label="Category"
              value={product.category}
            >
              <option value="">All categories</option>
              {options.categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </CatalogSelect>
            <CatalogSelect key={product.sort} name="sort" label="Sort by" value={product.sort}>
              <option value="updated">Recently updated</option>
              <option value="name">Name</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </CatalogSelect>
          </>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" pending={pending}>
            Apply filters
          </Button>
          {(query.q ||
            query.status ||
            product.brand ||
            product.category ||
            (product.sort && product.sort !== "updated")) && (
            <Link className={adminLink} href={base}>
              Clear filters
            </Link>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {pending && (
        <p role="status" className="text-sm text-secondary">
          Updating catalog results…
        </p>
      )}
    </form>
  );
}
