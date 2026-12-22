import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct } from "../../../lib/product-data";
import {
  Availability,
  Container,
  Disclosure,
  Price,
  StatusPanel,
} from "../../../components/ui/primitives";
import { ProductCard } from "../../../components/ui/product-card";
import { Gallery } from "./gallery";
import { WatchViewer } from "./watch-viewer";
import { Purchase } from "./purchase";
import { RetryProduct } from "./retry";
import { CompareToggle } from "../../../components/compare-toggle";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getProduct((await params).slug);
  if (result.status !== "ready")
    return {
      title: result.status === "missing" ? "Watch not found" : "Watch unavailable",
      robots: { index: false },
    };
  const { data } = result.product;
  const description = (data.shortDescription ?? data.description ?? data.name).slice(0, 160);
  const image = data.images[0];
  return {
    title: data.name,
    description,
    alternates: { canonical: `/products/${data.slug}` },
    openGraph: {
      title: data.name,
      description,
      images: image
        ? [
            {
              url: image.secureUrl,
              alt: image.alt,
              width: image.width,
              height: image.height,
            },
          ]
        : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const result = await getProduct((await params).slug);
  if (result.status === "missing") notFound();
  if (result.status !== "ready")
    return (
      <main className="py-12">
        <Container>
          <h1 className="mb-5 font-serif text-3xl">Watch details</h1>
          <StatusPanel title="Product details temporarily unavailable" error>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <RetryProduct />
              <Link
                href="/catalog"
                className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
              >
                Back to watches
              </Link>
            </div>
          </StatusPanel>
        </Container>
      </main>
    );

  const { data, related } = result.product;
  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: data.name,
    description: data.description ?? data.shortDescription ?? undefined,
    image: data.images.length ? data.images.map(({ secureUrl }) => secureUrl) : undefined,
    brand: data.brand ? { "@type": "Brand", name: data.brand.name } : undefined,
  };

  return (
    <main className="pb-16 pt-6 sm:pt-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
      <Container>
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex min-h-11 flex-wrap items-center gap-x-2 text-sm text-secondary"
        >
          <Link href="/catalog" className="inline-flex min-h-11 items-center hover:underline">
            Watches
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{data.name}</span>
        </nav>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
          <div className="lg:col-start-2 lg:row-start-1">
            {data.brand && (
              <Link
                href={`/catalog?brand=${data.brand.slug}`}
                className="inline-flex min-h-11 items-center text-sm text-secondary hover:underline"
              >
                {data.brand.name}
              </Link>
            )}
            <h1 className="break-words font-serif text-3xl sm:text-4xl">{data.name}</h1>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <p className="text-xl">
                <Price paisa={data.pricePaisa} />
              </p>
              <p className="text-sm">
                <Availability available={data.available} />
              </p>
            </div>
            {data.shortDescription && (
              <p className="mt-5 max-w-prose text-secondary">{data.shortDescription}</p>
            )}
            <CompareToggle slug={data.slug} />
          </div>
          <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2">
            <Gallery images={data.images} />
            <WatchViewer />
          </div>
          <div className="min-w-0 space-y-8 lg:col-start-2 lg:row-start-2">
            <Purchase
              id={data.id}
              slug={data.slug}
              pricePaisa={data.pricePaisa}
              quantityLimit={data.quantityLimit}
              available={data.available}
            />
            {data.categories.length > 0 && (
              <ul aria-label="Categories" className="flex flex-wrap gap-x-4">
                {data.categories.map(({ name, slug }) => (
                  <li key={slug}>
                    <Link
                      href={`/catalog?category=${slug}`}
                      className="inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline"
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {data.description && data.description !== data.shortDescription && (
              <section aria-labelledby="about-watch">
                <h2 id="about-watch" className="mb-3 text-lg font-semibold">
                  About this watch
                </h2>
                <p className="max-w-prose whitespace-pre-line text-secondary">{data.description}</p>
              </section>
            )}
            {data.specifications.length > 0 && (
              <Disclosure label="Specifications">
                <dl className="divide-y divide-interactive">
                  {data.specifications.map(({ name, value }, index) => (
                    <div
                      key={`${name}-${index}`}
                      className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4 py-3 text-sm [overflow-wrap:anywhere]"
                    >
                      <dt className="font-medium text-primary">{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </Disclosure>
            )}
          </div>
        </div>
        {related.length > 0 && (
          <section
            aria-labelledby="related-watches"
            className="mt-12 border-t border-interactive pt-8"
          >
            <h2 id="related-watches" className="mb-5 font-serif text-2xl">
              Related watches
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-6">
              {related.map(({ image, ...watch }) => (
                <ProductCard
                  key={watch.slug}
                  name={watch.name}
                  href={`/products/${watch.slug}`}
                  paisa={watch.pricePaisa}
                  available={watch.available}
                  media={
                    image ? (
                      <Image
                        src={image.secureUrl}
                        alt={image.alt}
                        width={image.width}
                        height={image.height}
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="h-full w-full object-cover"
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
          </section>
        )}
      </Container>
    </main>
  );
}
