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
import { fetchCatalog } from "../../lib/catalog-data";
import styles from "./catalog.module.css";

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
    <main className={styles.catalog}>
      <Container>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/" className="underline-offset-4 hover:underline">
            Home
          </Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">Watches</span>
        </nav>
        <div className={styles.heading}><h1>Watches</h1><p>Browse the collection, explore details and find your watch.</p></div>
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

