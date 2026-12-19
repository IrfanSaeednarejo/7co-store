import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogOptionsResponseSchema, CatalogResponseSchema } from "@sevenco/shared";
import { ProductCard } from "../components/ui/product-card";
import { actionClass, Container, StatusPanel } from "../components/ui/primitives";
import { RefreshButton } from "../components/ui/refresh-button";
import { fetchCatalog } from "../lib/catalog-data";
import styles from "./home.module.css";

const description =
  "Explore watches at Sevenco Store. Browse available models, compare specifications, and request an order in PKR.";
export const metadata: Metadata = {
  title: { absolute: "Sevenco Store | Watches" },
  description,
  alternates: { canonical: "/" },
  openGraph: { title: "Sevenco Store | Watches", description },
};

type Product = ReturnType<typeof CatalogResponseSchema.parse>["data"][number];
const catalog =
  "inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline underline-offset-4";

function Dial() {
  return (
    <div className={styles.dial} aria-hidden="true">
      <span className={styles.ring} />
      <span className={styles.hands} />
    </div>
  );
}

async function HeroMedia({ products }: { products: Promise<Product[] | null> }) {
  const lead = (await products)?.find(({ image }) => image);
  if (!lead?.image) return <Dial />;
  return (
    <figure className={styles.heroPhoto}>
      <Image
        src={lead.image.secureUrl}
        alt={lead.image.alt}
        fill
        priority
        sizes="(min-width: 1024px) 54vw, 100vw"
        className="object-contain"
      />
      <figcaption className="absolute inset-x-0 bottom-0 flex justify-end bg-canvas/90 px-4">
        <Link href={`/products/${lead.slug}`} className={catalog}>
          {lead.name}{" "}
          <span aria-hidden="true" className="ml-2">
            ↗
          </span>
        </Link>
      </figcaption>
    </figure>
  );
}

async function SelectedWatches({ products }: { products: Promise<Product[] | null> }) {
  const watches = await products;
  if (!watches)
    return (
      <StatusPanel title="Watches couldn’t load" error>
        <RefreshButton />
      </StatusPanel>
    );
  if (!watches.length)
    return <p className="text-secondary">Watches will appear here as they’re published.</p>;
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3">
      {watches.map(({ name, slug, image, pricePaisa, available }) => (
        <li key={slug} className="min-w-0">
          <ProductCard
            name={name}
            href={`/products/${slug}`}
            paisa={pricePaisa}
            available={available}
            media={
              image ? (
                <Image
                  src={image.secureUrl}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  sizes="(min-width: 1024px) 33vw, 50vw"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="grid h-full place-items-center px-2 text-center text-sm text-secondary">
                  Image unavailable
                </span>
              )
            }
          />
        </li>
      ))}
    </ul>
  );
}

async function Categories() {
  const options = await fetchCatalog("categories")
    .then(CatalogOptionsResponseSchema.parse)
    .catch(() => null);
  if (options && !options.data.length) return null;
  return (
    <section
      aria-labelledby="collections-heading"
      className="border-t border-interactive py-10 sm:py-14"
    >
      <h2 id="collections-heading" className="mb-5 font-serif text-2xl">
        Browse by category
      </h2>
      {!options ? (
        <StatusPanel title="Categories couldn’t load" error>
          <RefreshButton />
        </StatusPanel>
      ) : (
        <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {options.data.map(({ name, slug }) => (
            <li key={slug} className="min-w-0 border-b border-interactive">
              <Link
                href={`/catalog?category=${slug}`}
                className="flex min-h-14 items-center justify-between gap-3 py-2 text-primary hover:text-accent"
              >
                <span className="[overflow-wrap:anywhere]">{name}</span>
                <span aria-hidden="true" className="text-accent">
                  ↗
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function HomePage() {
  const products = fetchCatalog("products?sort=featured&pageSize=6")
    .then(CatalogResponseSchema.parse)
    .then(({ data }) => data)
    .catch(() => null);
  return (
    <main>
      <section aria-labelledby="home-title" className={styles.hero}>
        <Container>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <h1 id="home-title" className={styles.title}>
                The watch
                <br /> you’ll reach for.
              </h1>
              <p className="mt-5 max-w-[32ch] text-base leading-7 text-secondary sm:text-lg">
                Browse the Sevenco Store watch collection and find a piece that fits your day.
              </p>
              <Link
                href="/catalog"
                className={`${actionClass} mt-7 gap-4 bg-accent text-canvas hover:bg-accent-hover`}
              >
                Browse watches <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className={styles.heroMedia}>
              <Suspense fallback={<Dial />}>
                <HeroMedia products={products} />
              </Suspense>
            </div>
          </div>
        </Container>
      </section>
      <Container>
        <section aria-labelledby="featured-heading" className="py-10 sm:py-14">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
            <h2 id="featured-heading" className="font-serif text-2xl sm:text-3xl">
              Selected watches
            </h2>
            <Link href="/catalog" className={catalog}>
              View all watches{" "}
              <span aria-hidden="true" className="ml-2">
                ↗
              </span>
            </Link>
          </div>
          <Suspense
            fallback={
              <div aria-busy="true">
                <p role="status" className="mb-3 text-sm text-secondary">
                  Loading selected watches…
                </p>
                <div aria-hidden="true" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                  {[1, 2, 3].map((id) => (
                    <div key={id} className="aspect-[4/5] rounded-card bg-raised" />
                  ))}
                </div>
              </div>
            }
          >
            <SelectedWatches products={products} />
          </Suspense>
        </section>
        <Suspense fallback={null}>
          <Categories />
        </Suspense>
        <section className={styles.editorial} aria-labelledby="editorial-heading">
          <h2 id="editorial-heading" className="max-w-[16ch] font-serif text-2xl sm:text-3xl">
            Take a closer look.
          </h2>
          <div>
            <p className="max-w-[45ch] leading-7 text-secondary">
              Compare product photos, watch specifications and prices before you send an order
              request.
            </p>
            <Link href="/catalog" className={`${catalog} mt-2`}>
              Explore the catalog{" "}
              <span aria-hidden="true" className="ml-2">
                ↗
              </span>
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
