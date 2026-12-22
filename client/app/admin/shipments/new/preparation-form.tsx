"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function PreparationForm({ orderId, csrfToken }: { orderId: string; csrfToken: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<"courier" | "manual">("courier");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ signature: string; mutationId: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const details = method === "courier" ? { courierName: String(fields.get("courierName") ?? "").trim(), trackingNumber: String(fields.get("trackingNumber") ?? "").trim() } : { manualDetails: String(fields.get("manualDetails") ?? "").trim() };
    const internalNotes = String(fields.get("internalNotes") ?? "").trim();
    const signature = JSON.stringify({ method, ...details, internalNotes });
    if (!attempt.current || attempt.current.signature !== signature) attempt.current = { signature, mutationId: crypto.randomUUID() };
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/shipments/orders/${orderId}/shipment`, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ mutationId: attempt.current.mutationId, method, ...details, internalNotes }), cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not prepare shipment.");
      router.push(`/admin/shipments/${result.data.id}`);
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare shipment."); setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-6 max-w-xl space-y-4 rounded-card border border-interactive bg-surface p-5">
    <label className="grid gap-1">Delivery method<select value={method} onChange={(event) => setMethod(event.target.value as "courier" | "manual")} className="min-h-11 rounded-control border border-muted bg-canvas px-3"><option value="courier">Courier</option><option value="manual">Manual delivery</option></select></label>
    {method === "courier" ? <><label className="grid gap-1">Courier name<input name="courierName" required minLength={2} maxLength={100} className="min-h-11 rounded-control border border-muted bg-canvas px-3" /></label><label className="grid gap-1">Tracking number<input name="trackingNumber" required minLength={3} maxLength={100} className="min-h-11 rounded-control border border-muted bg-canvas px-3" /></label></> : <label className="grid gap-1">Manual delivery details<textarea name="manualDetails" required minLength={5} maxLength={500} className="min-h-24 rounded-control border border-muted bg-canvas p-3" /></label>}
    <label className="grid gap-1">Internal notes (staff only)<textarea name="internalNotes" maxLength={1000} className="min-h-24 rounded-control border border-muted bg-canvas p-3" /></label>
    {error && <p role="alert" className="text-error">{error}</p>}
    <button disabled={busy} className="min-h-11 rounded-control bg-accent px-5 font-semibold text-canvas disabled:opacity-50">{busy ? "Preparing…" : "Prepare shipment"}</button>
  </form>;
}
