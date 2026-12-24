"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  CatalogSortSchema,
  type CatalogOption,
  type CatalogQuery,
  type CatalogResponse,
} from "@sevenco/shared";
import { Button, Price, StatusPanel } from "../../components/ui/primitives";
import { TextField } from "../../components/ui/text-field";
import { Dialog } from "../../components/ui/dialog";
import { ProductCard } from "../../components/ui/product-card";
import { StorefrontImage } from "../../components/ui/storefront-image";
import { catalogHref, rupees, toPaisa } from "./query";
import styles from "./catalog.module.css";

const control = "min-h-11 w-full rounded-control border border-muted bg-surface px-3 text-primary";
const link =
  "inline-flex min-h-11 items-center rounded-control border border-interactive px-3 text-sm hover:border-muted hover:bg-surface";

function Filters({
  query,
  categories,
  brands,
  apply,
}: {
  query: CatalogQuery;
  categories: CatalogOption[];
  brands: CatalogOption[];
  apply: (query: CatalogQuery) => void;
}) {
  const [error, setError] = useState<string>();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const min = String(form.get("min") ?? "").trim();
    const max = String(form.get("max") ?? "").trim();
    const minPricePaisa = min ? toPaisa(min) : undefined;
    const maxPricePaisa = max ? toPaisa(max) : undefined;
    if ((min && minPricePaisa === undefined) || (max && maxPricePaisa === undefined)) {
      setError("Enter prices in PKR with up to two decimal places.");
      return;
    }
    if (
      minPricePaisa !== undefined &&
      maxPricePaisa !== undefined &&
      minPricePaisa > maxPricePaisa
    ) {
      setError("Maximum price must be at least the minimum price.");
      return;
    }
    setError(undefined);
    event.currentTarget.closest("dialog")?.close();
    apply({
      ...query,
      category: String(form.get("category") ?? "") || undefined,
      brand: String(form.get("brand") ?? "") || undefined,
      minPricePaisa,
      maxPricePaisa,
      page: 1,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {(
        [
          { label: "Category", key: "category", options: categories },
          { label: "Brand", key: "brand", options: brands },
        ] as const
      ).map(({ label, key, options }) => (
        <label key={key} className="block space-y-2 text-sm font-medium">
          <span>{label}</span>
          <select name={key} className={control} defaultValue={query[key] ?? ""}>
            <option value="">All {key === "brand" ? "brands" : "categories"}</option>
            {query[key] && !options.some(({ slug }) => slug === query[key]) && (
              <option value={query[key]}>{query[key]}</option>
            )}
            {options.map(({ slug, name }) => (
              <option value={slug} key={slug}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ))}
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">Price (PKR)</legend>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2">
          <TextField
            name="min"
            label="Minimum"
            inputMode="decimal"
            defaultValue={query.minPricePaisa === undefined ? "" : rupees(query.minPricePaisa)}
          />
          <TextField
            name="max"
            label="Maximum"
            inputMode="decimal"
            defaultValue={query.maxPricePaisa === undefined ? "" : rupees(query.maxPricePaisa)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </fieldset>
      <Button type="submit" className="w-full">
        Apply filters
      </Button>
    </form>
  );
}

export function CatalogView({
  query,
  categories,
  brands,
  result,
  invalid,
  unavailable,
  filtersUnavailable,
}: {
  query: CatalogQuery;
  categories: CatalogOption[];
  brands: CatalogOption[];
  result?: CatalogResponse;
  invalid: boolean;
  unavailable: boolean;
  filtersUnavailable: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const href = catalogHref(query);
  function apply(next: CatalogQuery) {
    startTransition(() => router.push(catalogHref(next), { scroll: false }));
  }
  const filterProps = { query, categories, brands, apply };
  const chips = [
    { key: "q", label: query.q ? `Search: ${query.q}` : null },
    {
      key: "category",
      label: categories.find(({ slug }) => slug === query.category)?.name ?? query.category,
    },
    { key: "brand", label: brands.find(({ slug }) => slug === query.brand)?.name ?? query.brand },
    {
      key: "minPricePaisa",
      label:
        query.minPricePaisa !== undefined ? (
          <>
            From <Price paisa={query.minPricePaisa} />
          </>
        ) : null,
    },
    {
      key: "maxPricePaisa",
      label:
        query.maxPricePaisa !== undefined ? (
          <>
            Up to <Price paisa={query.maxPricePaisa} />
          </>
        ) : null,
    },
  ] as const;

  return (
    <>
      <form
        key={href}
        className={`${styles.searchForm} mb-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]`}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const sort = CatalogSortSchema.parse(form.get("sort"));
          apply({ ...query, q: String(form.get("q") ?? "").trim() || undefined, sort, page: 1 });
        }}
      >
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              type="search"
              name="q"
              label="Search watches"
              maxLength={100}
              defaultValue={query.q}
            />
          </div>
          <Button type="submit">Search</Button>
        </div>
        <label className="block space-y-2 text-sm font-medium">
          <span>Sort by</span>
          <select
            name="sort"
            className={control}
            defaultValue={query.sort}
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </form>
      {filtersUnavailable && !unavailable && (
        <div className="mb-5">
          <StatusPanel title="Some filter options couldn’t load" error>
            <Button variant="secondary" onClick={() => startTransition(() => router.refresh())}>
              Reload filters
            </Button>
          </StatusPanel>
        </div>
      )}
      <div className="mb-5 lg:hidden" key={`mobile-${href}`}>
        <Dialog trigger="Filters" title="Filter watches" placement="end">
          <Filters {...filterProps} />
        </Dialog>
      </div>
      <div className={`${styles.layout} grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]`}>
        <aside
          aria-label="Watch filters"
          className={`${styles.filters} hidden border-r border-interactive pr-6 lg:block`}
          key={`desktop-${href}`}
        >
          <h2 className="mb-5 font-semibold">Filters</h2>
          <Filters {...filterProps} />
        </aside>
        <section aria-label="Catalog results" className={styles.results}>
          <p className="mb-3 text-sm text-secondary" role="status">
            {pending
              ? "Updating watches…"
              : result
                ? `${result.meta.totalItems} ${result.meta.totalItems === 1 ? "watch" : "watches"}`
                : ""}
          </p>
          {chips.some(({ label }) => label) && (
            <ul aria-label="Active filters" className="mb-5 flex flex-wrap gap-2">
              {chips.map(
                ({ key, label }) =>
                  label && (
                    <li key={key} className="min-w-0">
                      <Link
                        className={`${link} max-w-full break-all`}
                        href={catalogHref({ ...query, [key]: undefined, page: 1 })}
                      >
                        <span className="sr-only">Remove filter: </span>
                        <span>
                          {label} <span aria-hidden="true">×</span>
                        </span>
                      </Link>
                    </li>
                  ),
              )}
              <li>
                <Link className={link} href="/catalog">
                  Clear all
                </Link>
              </li>
            </ul>
          )}
          <div aria-busy={pending}>
            {pending ? (
              <div aria-hidden="true" className="grid grid-cols-2 gap-4 xl:grid-cols-3">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="aspect-[4/5] rounded-card bg-raised" />
                ))}
              </div>
            ) : invalid ? (
              <StatusPanel title="Some filters were invalid" error>
                <Link className={link} href="/catalog">
                  Reset catalog
                </Link>
              </StatusPanel>
            ) : unavailable ? (
              <StatusPanel title="Catalog temporarily unavailable" error>
                <Button variant="secondary" onClick={() => startTransition(() => router.refresh())}>
                  Try again
                </Button>
              </StatusPanel>
            ) : result?.data.length ? (
              <>
                <div className={`${styles.productGrid} grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 xl:grid-cols-3`}>
                  {result.data.map(({ image, ...product }) => (
                    <ProductCard
                      key={product.slug}
                      name={product.name}
                      href={`/products/${product.slug}`}
                      paisa={product.pricePaisa}
                      available={product.available}
                      media={
                        image ? (
                          <StorefrontImage
                            src={image.secureUrl}
                            alt={image.alt}
                            width={image.width}
                            height={image.height}
                            sizes="(min-width: 1280px) 29vw, (min-width: 1024px) 38vw, 50vw"
                            className={styles.productImage}
                          />
                        ) : (
                          <span className="grid h-full place-items-center px-2 text-center text-sm text-secondary">
                            Image unavailable
                          </span>
                        )
                      }
                    />
                  ))}
                </div>
                {result.meta.totalPages > 1 && (
                  <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center gap-3">
                    {result.meta.page > 1 && (
                      <Link
                        className={link}
                        href={catalogHref({ ...query, page: result.meta.page - 1 })}
                      >
                        Previous
                      </Link>
                    )}
                    <span className="text-sm text-secondary">
                      Page {result.meta.page} of {result.meta.totalPages}
                    </span>
                    {result.meta.page < result.meta.totalPages && (
                      <Link
                        className={link}
                        href={catalogHref({ ...query, page: result.meta.page + 1 })}
                      >
                        Next
                      </Link>
                    )}
                  </nav>
                )}
              </>
            ) : (
              <StatusPanel title="No watches found">
                <p className="mb-2">Try a different search or clear your filters.</p>
                <Link className={link} href="/catalog">
                  Clear filters
                </Link>
              </StatusPanel>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

