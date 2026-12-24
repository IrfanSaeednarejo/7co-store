import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { CatalogOptionsResponseSchema, CatalogResponseSchema } from "@sevenco/shared";
import { ProductCard } from "../../components/ui/product-card";
import { StorefrontImage } from "../../components/ui/storefront-image";
import { Availability, Container, Price, StatusPanel } from "../../components/ui/primitives";
import { RefreshButton } from "../../components/ui/refresh-button";
import { fetchCatalog } from "../../lib/catalog-data";
import styles from "../home.module.css";
import { HeroVideo } from "../hero-video";
import { SelectedWatchesRow } from "../selected-watches";
import { SampleReviews } from "../sample-reviews";

const description = "Explore watches at Sevenco Store. Browse available models, explore specifications, and request an order in PKR.";
export const metadata: Metadata = {
  title: { absolute: "Sevenco Store | Watches" }, description,
  alternates: { canonical: "/" },
  openGraph: { title: "Sevenco Store | Watches", description },
};

type Product = ReturnType<typeof CatalogResponseSchema.parse>["data"][number];
function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={styles.arrow}><path d="M4 12h16m-6-6 6 6-6 6" /></svg>;
}
function leadWatch(watches: Product[] | null) {
  return watches?.find((watch) => watch.available && watch.image) ?? null;
}
async function HeroMedia({ products }: { products: Promise<Product[] | null> }) {
  const lead = leadWatch(await products);
  if (!lead?.image) return null;
  return <div className={styles.photoCaption}>
      <span className={styles.leadLabel}>Selected watch</span>
      <div className={styles.leadDetails}><Link href={`/products/${lead.slug}`} className={styles.leadName}>{lead.name}</Link><div className={styles.leadFacts}><Price paisa={lead.pricePaisa} /><Availability available={lead.available} /></div></div>
      <Link href={`/products/${lead.slug}`} className={styles.leadAction} aria-label={`View watch: ${lead.name}`}><span>View watch</span><Arrow /></Link>
  </div>;
}
async function SelectedWatches({ products }: { products: Promise<Product[] | null> }) {
  const watches = await products;
  if (!watches) return <StatusPanel title="Watches couldn’t load" error><RefreshButton /></StatusPanel>;
  if (!watches.length) return <p className={styles.muted}>Watches will appear here as they’re published.</p>;
  const lead = leadWatch(watches);
  const remaining = watches.filter((watch) => watch.slug !== lead?.slug);
  if (!remaining.length) return <p className={styles.muted}>Browse the catalog for current availability.</p>;
  return <SelectedWatchesRow><ul className={`${styles.products} ${styles.carouselProducts}`}>{remaining.map(({ name, slug, image, pricePaisa, available }) => <li key={slug}>
    <ProductCard name={name} href={`/products/${slug}`} paisa={pricePaisa} available={available} media={image ?
      <StorefrontImage src={image.secureUrl} alt={image.alt} width={image.width} height={image.height} sizes="(max-width: 600px) 84vw, (max-width: 1023px) 47vw, 32vw" className={`${styles.productImage} ${image.width > image.height ? styles.landscapeProduct : ""}`} /> :
      <span className={styles.imageMissing}>Image unavailable</span>}
      action={<span className={styles.cardAction}>View watch <Arrow /></span>} />
  </li>)}</ul></SelectedWatchesRow>;
}
async function Categories() {
  const options = await fetchCatalog("categories").then(CatalogOptionsResponseSchema.parse).catch(() => null);
  if (options && !options.data.length) return null;
  return <section aria-labelledby="collections-heading" className={styles.categories}><Container>
    <div className={styles.sectionIntro}><h2 id="collections-heading">Browse by category</h2><p>Find your way through the collection.</p></div>
    {!options ? <StatusPanel title="Categories couldn’t load" error><RefreshButton /></StatusPanel> :
      <ul className={styles.categoryList}>{options.data.map(({ name, slug }) => <li key={slug}><Link href={`/catalog?category=${encodeURIComponent(slug)}`}><span>{name}</span><Arrow /></Link></li>)}</ul>}
  </Container></section>;
}
export default function HomePage() {
  const products = fetchCatalog("products?sort=featured&pageSize=6").then(CatalogResponseSchema.parse).then(({ data }) => data).catch(() => null);
  return <main className={styles.home}>
    <link rel="preload" href="/fonts/inter/InterVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
    <section aria-labelledby="home-title" className={styles.hero}><div className={styles.heroGrid}>
      <div className={styles.heroMedia}><HeroVideo /><Suspense fallback={null}><HeroMedia products={products} /></Suspense></div>
      <div className={styles.heroCopy}><h1 id="home-title" className={styles.title}>Find the watch for your day.</h1>
        <p>Browse the Sevenco Store watch collection and find a piece that fits your day.</p>
        <Link href="/catalog" className={styles.primaryAction}>Browse watches <Arrow /></Link>
      </div>
    </div></section>
    <section aria-labelledby="featured-heading" className={styles.featured}><Container>
      <div className={styles.sectionHeader}><h2 id="featured-heading">Selected watches</h2><Link href="/catalog" className={styles.textLink}>View all watches <Arrow /></Link></div>
      <Suspense fallback={<div aria-busy="true"><p role="status" className={styles.muted}>Loading selected watches…</p><div aria-hidden="true" className={styles.products}>{[1, 2, 3].map(id => <div key={id} className={styles.skeleton} />)}</div></div>}><SelectedWatches products={products} /></Suspense>
    </Container></section><Suspense fallback={<div className={styles.categoryLoading} role="status">Loading categories…</div>}><Categories /></Suspense>
    <section className={styles.editorial} aria-labelledby="editorial-heading"><Container>
      <div className={styles.storyGrid}>
        <div className={styles.storyMedia}>
          <Image src="/media/sevenco-story.webp" alt="Two people examining watches" fill sizes="(min-width: 1440px) 1200px, (min-width: 768px) 90vw, 135vw" className={styles.storyImage} />
        </div>
        <div className={styles.storyCopy}>
          <p className={styles.storyLabel}>Our story</p>
          <h2 id="editorial-heading">A watch for your moments</h2>
          <p>At Sevenco, we believe a watch can be part of the everyday and the moments you remember. Explore the collection and find a piece that feels right for you.</p>
          <Link href="/catalog" className={styles.storyAction}>Explore watches <Arrow /></Link>
        </div>
      </div>
    </Container></section>
    <SampleReviews />
  </main>;
}


