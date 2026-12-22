"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { readComparison, setComparison, subscribeComparison } from "../lib/comparison";

export function CompareToggle({ slug }: { slug: string }) {
  const snapshot = useSyncExternalStore(subscribeComparison, readComparison, () => "[]");
  const slugs: string[] = JSON.parse(snapshot);
  const selected = slugs.includes(slug);
  const [message, setMessage] = useState("");
  return <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
    <button type="button" aria-pressed={selected} onClick={() => {
      try {
        if (selected) { setComparison(slugs.filter((item) => item !== slug)); setMessage("Removed from comparison."); }
        else if (slugs.length >= 3) setMessage("Compare up to three watches. Remove one first.");
        else { setComparison([...slugs, slug]); setMessage("Added to comparison."); }
      } catch { setMessage("Comparison storage is unavailable in this browser."); }
    }} className="min-h-11 rounded-control border border-interactive px-3 text-accent hover:border-muted">
      {selected ? "Remove from compare" : "Compare watch"}
    </button>
    {slugs.length > 0 && <Link href="/compare" className="inline-flex min-h-11 items-center text-accent underline">View comparison ({slugs.length})</Link>}
    <span role="status" className="text-secondary">{message}</span>
  </div>;
}
