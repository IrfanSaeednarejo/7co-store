import type { Metadata } from "next";
import Link from "next/link";
import {
  CatalogOptionsResponseSchema,
  CatalogQuerySchema,
  CatalogResponseSchema,
} from "@sevenco/shared";
import { Container } from "../../components/ui/primitives";
import { CatalogView } from "./catalog-view";
import { catalogParams } from "./query";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const query = CatalogQuerySchema.safeParse(params);
  const category = query.success ? query.data.category?.split("-").join(" ") : undefined;
  return {
    title: category ? `Watches in ${category}` : "Watches",
    description: "Browse Sevenco Store watches by category, brand and price in PKR.",
    alternates: { canonical: "/catalog" },
    robots: { index: Object.keys(params).length === 0, follow: true },
  };
}

async function fetchCatalog(path: string): Promise<unknown> {
  const origin = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1";
  const response = await fetch(`${origin.replace(/\/$/, "")}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(`Catalog API returned ${response.status}`);
  return response.json();
}

export default async function CatalogPage({ searchParams }: Props) {
  const parsed = CatalogQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : CatalogQuerySchema.parse({});
  const [products, categories, brands] = await Promise.allSettled([
    parsed.success
      ? fetchCatalog(`products?${catalogParams(query)}`).then(CatalogResponseSchema.parse)
      : undefined,
    fetchCatalog("categories").then(CatalogOptionsResponseSchema.parse),
    fetchCatalog("brands").then(CatalogOptionsResponseSchema.parse),
  ]);
  return (
    <main className="pb-16 pt-8 sm:pt-12">
      <Container>
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-secondary">
          <Link href="/" className="underline-offset-4 hover:underline">
            Home
          </Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">Watches</span>
        </nav>
        <h1 className="mb-8 font-serif text-3xl sm:text-4xl">Watches</h1>
        <CatalogView
          query={query}
          result={products.status === "fulfilled" ? products.value : undefined}
          categories={categories.status === "fulfilled" ? categories.value.data : []}
          brands={brands.status === "fulfilled" ? brands.value.data : []}
          invalid={!parsed.success}
          unavailable={products.status === "rejected"}
          filtersUnavailable={categories.status === "rejected" || brands.status === "rejected"}
        />
      </Container>
    </main>
  );
}
