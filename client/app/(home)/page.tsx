import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogOptionsResponseSchema, CatalogResponseSchema } from "@sevenco/shared";
import { ProductCard } from "../../components/ui/product-card";
import { StorefrontImage } from "../../components/ui/storefront-image";
import { Availability, Container, Price, StatusPanel } from "../../components/ui/primitives";
import { RefreshButton } from "../../components/ui/refresh-button";
import { fetchCatalog } from "../../lib/catalog-data";
import styles from "../home.module.css";
import { HeroImage } from "../hero-image";

const description = "Explore watches at Sevenco Store. Browse available models, compare specifications, and request an order in PKR.";
export const metadata: Metadata = {
  title: { absolute: "Sevenco Store | Watches" }, description,
  alternates: { canonical: "/" },
  openGraph: { title: "Sevenco Store | Watches", description },
};

type Product = ReturnType<typeof CatalogResponseSchema.parse>["data"][number];
function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={styles.arrow}><path d="M4 12h16m-6-6 6 6-6 6" /></svg>;
}
function HeroFallback() {
  return <div className={styles.heroFallback}><p>Explore the current collection.</p><Link href="/catalog" className={styles.textLink}>Browse watches <Arrow /></Link></div>;
}
function HeroLoading() {
  return <div className={styles.heroLoading} aria-hidden="true" />;
}
function leadWatch(watches: Product[] | null) {
  return watches?.find((watch) => watch.available && watch.image) ?? null;
}
async function HeroMedia({ products }: { products: Promise<Product[] | null> }) {
  const lead = leadWatch(await products);
  if (!lead?.image) return <HeroFallback />;
  return <figure className={styles.heroPhoto}>
    <div className={styles.heroPicture}><HeroImage src={lead.image.secureUrl} alt={lead.image.alt} /></div>
    <figcaption className={styles.photoCaption}>
      <div className={styles.leadDetails}><Link href={`/products/${lead.slug}`} className={styles.leadName}>{lead.name}</Link><div className={styles.leadFacts}><Price paisa={lead.pricePaisa} /><Availability available={lead.available} /></div></div>
      <Link href={`/products/${lead.slug}`} className={styles.leadAction} aria-label={`View watch: ${lead.name}`}><span>View watch</span><Arrow /></Link>
    </figcaption>
  </figure>;
}
async function SelectedWatches({ products }: { products: Promise<Product[] | null> }) {
  const watches = await products;
  if (!watches) return <StatusPanel title="Watches couldn’t load" error><RefreshButton /></StatusPanel>;
  if (!watches.length) return <p className={styles.muted}>Watches will appear here as they’re published.</p>;
  const lead = leadWatch(watches);
  const remaining = watches.filter((watch) => watch.slug !== lead?.slug);
  if (!remaining.length) return <p className={styles.muted}>Browse the catalog for current availability.</p>;
  return <ul className={styles.products}>{remaining.map(({ name, slug, image, pricePaisa, available }) => <li key={slug}>
    <ProductCard name={name} href={`/products/${slug}`} paisa={pricePaisa} available={available} media={image ?
      <StorefrontImage src={image.secureUrl} alt={image.alt} width={image.width} height={image.height} sizes="(min-width: 1024px) 25vw, 50vw" className={styles.productImage} /> :
      <span className={styles.imageMissing}>Image unavailable</span>} />
  </li>)}</ul>;
}
async function Categories() {
  const options = await fetchCatalog("categories").then(CatalogOptionsResponseSchema.parse).catch(() => null);
  if (options && !options.data.length) return null;
  return <section aria-labelledby="collections-heading" className={styles.categories}>
    <div className={styles.sectionIntro}><h2 id="collections-heading">Browse by category</h2><p>Find your way through the collection.</p></div>
    {!options ? <StatusPanel title="Categories couldn’t load" error><RefreshButton /></StatusPanel> :
      <ul className={styles.categoryList}>{options.data.map(({ name, slug }) => <li key={slug}><Link href={`/catalog?category=${encodeURIComponent(slug)}`}><span>{name}</span><Arrow /></Link></li>)}</ul>}
  </section>;
}
export default function HomePage() {
  const products = fetchCatalog("products?sort=featured&pageSize=6").then(CatalogResponseSchema.parse).then(({ data }) => data).catch(() => null);
  return <main className={styles.home}>
    <link rel="preload" href="/fonts/inter/InterVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
    <section aria-labelledby="home-title" className={styles.hero}><Container><div className={styles.heroGrid}>
      <div className={styles.heroCopy}><h1 id="home-title" className={styles.title}>Find the watch for your day.</h1>
        <p>Browse the Sevenco Store watch collection and find a piece that fits your day.</p>
        <Link href="/catalog" className={styles.primaryAction}>Browse watches <Arrow /></Link>
      </div>
      <div className={styles.heroMedia}><Suspense fallback={<HeroLoading />}><HeroMedia products={products} /></Suspense></div>
    </div></Container></section>
    <Container><section aria-labelledby="featured-heading" className={styles.featured}>
      <div className={styles.sectionHeader}><h2 id="featured-heading">Selected watches</h2><Link href="/catalog" className={styles.textLink}>View all watches <Arrow /></Link></div>
      <Suspense fallback={<div aria-busy="true"><p role="status" className={styles.muted}>Loading selected watches…</p><div aria-hidden="true" className={styles.products}>{[1, 2, 3].map(id => <div key={id} className={styles.skeleton} />)}</div></div>}><SelectedWatches products={products} /></Suspense>
    </section><Suspense fallback={<div className={styles.categoryLoading} role="status">Loading categories…</div>}><Categories /></Suspense>
    <section className={styles.editorial} aria-labelledby="editorial-heading"><h2 id="editorial-heading">Take a closer look.</h2><div><p>Compare product photos, watch specifications and prices before you send an order request.</p><Link href="/compare" className={styles.textLink}>Compare watches <Arrow /></Link></div></section></Container>
  </main>;
}


