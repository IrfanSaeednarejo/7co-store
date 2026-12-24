"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { ProductDetailResponse } from "@sevenco/shared";
import { Price, StatusPanel } from "../../components/ui/primitives";
import { StorefrontImage } from "../../components/ui/storefront-image";
import { readComparison, setComparison, subscribeComparison } from "../../lib/comparison";
import styles from "./compare.module.css";

type Product = ProductDetailResponse["data"];
type Entry = { slug: string; state: "ready"; product: Product } | { slug: string; state: "missing" };
const link = "inline-flex min-h-11 items-center text-accent underline";
export function ComparisonView() {
  const snapshot = useSyncExternalStore(subscribeComparison, readComparison, () => "[]");
  const slugs: string[] = JSON.parse(snapshot);
  const [result, setResult] = useState<{ key: string; entries?: Entry[] }>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const selected: string[] = JSON.parse(snapshot);
    if (!selected.length) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/compare", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slugs: selected }), signal: controller.signal });
        if (!response.ok) throw new Error("Unavailable");
        const body = await response.json() as { data: Entry[] };
        if (!controller.signal.aborted) setResult({ key: snapshot, entries: body.data });
      } catch { if (!controller.signal.aborted) setResult({ key: snapshot }); }
    })();
    return () => controller.abort();
  }, [snapshot, retry]);
  const entries = result?.key === snapshot ? result.entries : undefined;
  const specs = [...new Set((entries ?? []).flatMap((entry) => entry.state === "ready" ? entry.product.specifications.map((spec) => spec.name) : []))];
  const remove = (slug: string) => { try { setComparison(slugs.filter((item) => item !== slug)); } catch { setResult({ key: snapshot }); } };
  return <>
    <h1 className={styles.title}>Compare watches</h1>
    <p className={styles.intro}>Compare up to three watches using current catalog details. Missing specifications are marked as not specified.</p>
    <div className="mt-4 flex flex-wrap gap-4"><Link href="/catalog" className={link}>Browse watches</Link>
      {slugs.length > 0 && <button type="button" className={link} onClick={() => { try { setComparison([]); } catch { /* Storage unavailable. */ } }}>Clear comparison</button>}
    </div>
    {!slugs.length ? <div className="mt-6"><StatusPanel title="No watches selected">Use Compare watch on a product card or detail page.</StatusPanel></div>
      : result?.key !== snapshot ? <p role="status" className="mt-6">Loading current watch details…</p>
      : !entries ? <div className="mt-6"><StatusPanel title="Comparison unavailable" error><button type="button" className={link} onClick={() => { setResult(undefined); setRetry((value) => value + 1); }}>Try again</button></StatusPanel></div>
      : <><p className={styles.scrollHint}>Scroll horizontally to see all watches.</p><div className={`${styles.tableRegion} mt-6 overflow-x-auto rounded-card border border-interactive`} role="region" aria-label="Watch comparison" tabIndex={0}>
        <table className="w-full min-w-[620px] border-collapse text-left text-sm">
          <caption className="sr-only">Current product information for selected watches</caption>
          <thead><tr><th scope="col" className="w-40 bg-raised p-3">Detail</th>{entries.map((entry) => <th scope="col" key={entry.slug} className="min-w-48 border-l border-interactive p-3 align-top">
            {entry.state === "ready" && entry.product.images[0] ? <StorefrontImage src={entry.product.images[0].secureUrl} sizes="160px" fallbackClassName="mb-2 grid h-32 place-items-center bg-raised text-secondary" alt={entry.product.images[0].alt} width={160} height={160} className="mb-2 h-32 w-full object-contain" /> : <div className="mb-2 grid h-32 place-items-center bg-raised text-secondary">Image unavailable</div>}
            <span className="block font-semibold">{entry.state === "ready" ? entry.product.name : entry.slug}</span>
            <span className="block text-secondary">{entry.state === "missing" ? "No longer published" : "Current catalog details"}</span>
            <Link href={`/products/${entry.slug}`} className={link}>View details</Link>
            <button type="button" onClick={() => remove(entry.slug)} className={`${link} ml-3`}>Remove</button>
          </th>)}</tr></thead>
          <tbody>{[
            { label: "Brand", value: (p: Product) => p.brand?.name ?? "Not specified" },
            { label: "Price", value: (p: Product) => <Price paisa={p.pricePaisa} /> },
            { label: "Availability", value: (p: Product) => p.available ? "Available" : "Unavailable" },
            ...specs.map((name) => ({ label: name, value: (p: Product) => p.specifications.find((spec) => spec.name === name)?.value ?? "Not specified" })),
          ].map((row) => <tr key={row.label} className="border-t border-interactive"><th scope="row" className="bg-raised p-3 font-medium">{row.label}</th>
            {entries.map((entry) => <td key={entry.slug} className="border-l border-interactive p-3 align-top [overflow-wrap:anywhere]">{entry.state === "ready" ? row.value(entry.product) : "Unavailable"}</td>)}
          </tr>)}</tbody>
        </table>
      </div></>}
  </>;
}
