import { slugSchema } from "@sevenco/shared";

const key = "sevenco.compare.v1";
const eventName = "sevenco:compare-change";

export function readComparison() {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(parsed)) return "[]";
    const slugs = parsed.filter((value): value is string => slugSchema.safeParse(value).success);
    return JSON.stringify([...new Set(slugs)].slice(0, 3));
  } catch { return "[]"; }
}
export function subscribeComparison(callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) callback(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, callback);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(eventName, callback); };
}
export function setComparison(slugs: string[]) {
  const safe = [...new Set(slugs)].filter((slug) => slugSchema.safeParse(slug).success).slice(0, 3);
  localStorage.setItem(key, JSON.stringify(safe));
  window.dispatchEvent(new Event(eventName));
}
