"use client";

import { useEffect, useRef, useState } from "react";
import {
  CatalogOptionsResponseSchema,
  CatalogResponseSchema,
  type CatalogOption,
} from "@sevenco/shared";

type Kind = "categories" | "brands";
type Entry = CatalogOption & { kind: Kind; state: "unchecked" | "ready" | "empty" | "error" };
type Snapshot = { entries: Entry[]; failed: Kind[]; started: boolean; busy: boolean };
const initial: Snapshot = { entries: [], failed: [], started: false, busy: false };

export function useNavbarData() {
  const [snapshot, setSnapshot] = useState<Snapshot>(initial);
  const current = useRef<Snapshot>(initial);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function load(retry = false) {
    if (current.current.busy) return;
    const previous = current.current;
    const abort = new AbortController();
    controller.current = abort;
    function publish(value: Snapshot) {
      current.current = value;
      if (!abort.signal.aborted) setSnapshot(value);
    }
    publish({ ...previous, started: true, busy: true });
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1").replace(
      /\/$/,
      "",
    );
    async function read(path: string): Promise<unknown> {
      const response = await fetch(`${base}/${path}`, {
        cache: "no-store",
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6500)]),
      });
      if (!response.ok) throw new Error("Navigation unavailable");
      return response.json();
    }
    const entries = previous.entries.map((entry) => ({ ...entry }));
    const failed: Kind[] = [];
    const kinds: Kind[] = !previous.started
      ? ["categories", "brands"]
      : retry
        ? previous.failed
        : [];
    await Promise.all(
      kinds.map(async (kind) => {
        try {
          const options = CatalogOptionsResponseSchema.parse(await read(kind)).data;
          const seen = new Set<string>();
          for (const option of options) {
            if (seen.has(option.slug)) continue;
            seen.add(option.slug);
            entries.push({ ...option, kind, state: "unchecked" });
          }
        } catch {
          failed.push(kind);
        }
      }),
    );
    const remainingFailures = [
      ...previous.failed.filter((kind) => !kinds.includes(kind)),
      ...failed,
    ];
    // Stable group order; retain the API's ordering within each group.
    entries.sort((a, b) => Number(a.kind === "brands") - Number(b.kind === "brands"));
    const batch = entries
      .filter((entry) =>
        retry
          ? entry.state === "error" || (kinds.includes(entry.kind) && entry.state === "unchecked")
          : entry.state === "unchecked",
      )
      .slice(0, 12);
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, batch.length) }, async () => {
        while (cursor < batch.length && !abort.signal.aborted) {
          const entry = batch[cursor++];
          if (!entry) break;
          try {
            const key = entry.kind === "categories" ? "category" : "brand";
            const result = CatalogResponseSchema.parse(
              await read(`products?${key}=${encodeURIComponent(entry.slug)}&pageSize=1`),
            );
            entry.state = result.meta.totalItems > 0 ? "ready" : "empty";
          } catch {
            entry.state = "error";
          }
        }
      }),
    );
    if (!abort.signal.aborted)
      publish({ entries, failed: remainingFailures, started: true, busy: false });
  }
  return { ...snapshot, load };
}
