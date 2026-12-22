import Link from "next/link";
import type { ReactNode } from "react";
import { Availability, Price } from "./primitives";
import { ProductLinkStatus } from "./product-link-status";
import { CompareToggle } from "../compare-toggle";

export function ProductCard({
  name,
  href,
  paisa,
  available,
  media,
}: {
  name: string;
  href: string;
  paisa: number;
  available: boolean;
  media?: ReactNode;
}) {
  const comparisonSlug = /^\/products\/([a-z0-9-]+)$/.exec(href)?.[1];
  return (
    <article className="min-w-0">
      <Link href={href} className="group block rounded-card">
        <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-raised">
          {media}
          <ProductLinkStatus />
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-lg font-medium [overflow-wrap:anywhere] group-hover:underline">
            {name}
          </h3>
          <Price paisa={paisa} />
        </div>
        <p className="mt-1 text-sm">
          <Availability available={available} />
        </p>
      </Link>
      {comparisonSlug && <CompareToggle slug={comparisonSlug} />}
    </article>
  );
}
