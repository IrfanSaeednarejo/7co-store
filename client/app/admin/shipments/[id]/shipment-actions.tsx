"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ShipmentDetail } from "../../../../lib/admin-shipments";

export function ShipmentActions({ shipment, csrfToken }: { shipment: ShipmentDetail; csrfToken: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const attempt = useRef<{ signature: string; mutationId: string } | null>(null);
  const next: Record<string, string[]> = {
    preparing: ["dispatched"], dispatched: ["in-transit", "delivered", "delivery-failed"],
    "in-transit": ["delivered", "delivery-failed"], "delivery-failed": shipment.returns.length ? [] : ["in-transit"],
  };
  async function send(path: string, method: "POST" | "PATCH", details: Record<string, unknown>, confirmation?: string) {
    if (busy || (confirmation && !window.confirm(confirmation))) return;
    const signature = JSON.stringify({ path, method, details });
    if (!attempt.current || attempt.current.signature !== signature) attempt.current = { signature, mutationId: crypto.randomUUID() };
    setBusy(true); setError(""); setFeedback("");
    try {
      const response = await fetch(`/api/admin/shipments/${path}`, { method, headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify({ mutationId: attempt.current.mutationId, expectedRevision: shipment.revision, ...details }), cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Shipment action failed.");
      setFeedback("Shipment updated.");
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Shipment action failed."); }
    finally { setBusy(false); }
  }
  function transition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const to = String(form.get("to") ?? "");
    if (!next[shipment.status]?.includes(to)) { setError("Choose an available transition."); return; }
    const failureReason = String(form.get("failureReason") ?? "").trim();
    if (to === "delivery-failed" && failureReason.length < 3) { setError("Enter a failure reason of at least 3 characters."); return; }
    const confirmation = to === "dispatched" ? `Dispatch every item in ${shipment.order.reference}? This will consume all reservations and reduce physical stock.` : undefined;
    void send(`shipments/${shipment.id}/status`, "PATCH", { from: shipment.status, to, ...(to === "delivery-failed" ? { failureReason } : {}) }, confirmation);
  }
  function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "").trim();
    if (reason.length < 3) { setError("Enter a return reason of at least 3 characters."); return; }
    const lines = shipment.order.items.flatMap((item) => {
      const received = Number(form.get(`received-${item.productId}`) ?? 0);
      const sellable = Number(form.get(`sellable-${item.productId}`) ?? 0);
      return received > 0 ? [{ productId: item.productId, received, sellable, unsellable: received - sellable }] : [];
    });
    if (!lines.length || lines.some((line) => !Number.isSafeInteger(line.received) || !Number.isSafeInteger(line.sellable) || line.sellable < 0 || line.sellable > line.received)) { setError("Enter received and inspected sellable quantities."); return; }
    const restock = lines.reduce((sum, line) => sum + line.sellable, 0);
    void send(`shipments/${shipment.id}/returns`, "POST", { reason, lines }, `Record this physical return receipt and add ${restock} inspected sellable units to inventory?`);
  }
  return <section className="rounded-card border border-interactive bg-surface p-5" aria-labelledby="shipment-actions-title">
    <h2 id="shipment-actions-title" className="text-xl font-semibold">Lifecycle actions</h2>
    {next[shipment.status]?.length ? <form onSubmit={transition} className="mt-4 space-y-3">
      <label className="grid gap-1">Next status<select name="to" className="min-h-11 rounded-control border border-muted bg-canvas px-3">{(next[shipment.status] ?? []).map((status) => <option key={status} value={status}>{status.replaceAll("-", " ")}</option>)}</select></label>
      {["dispatched", "in-transit"].includes(shipment.status) && <label className="grid gap-1">Internal failure reason (required for failure)<textarea name="failureReason" maxLength={1000} className="min-h-24 rounded-control border border-muted bg-canvas p-3" /></label>}
      <button disabled={busy} className="min-h-11 rounded-control bg-accent px-5 font-semibold text-canvas disabled:opacity-50">Save status</button>
    </form> : <p className="mt-3 text-secondary">No delivery status action is available.</p>}
    {["delivery-failed", "delivered"].includes(shipment.status) && <form onSubmit={receive} className="mt-6 space-y-4 border-t border-interactive pt-5">
      <h3 className="font-semibold">Receive and inspect returned watches</h3>
      {shipment.order.items.map((item) => { const prior = shipment.returns.flatMap((receipt) => receipt.lines).filter((line) => line.productId === item.productId).reduce((sum, line) => sum + line.received, 0); const remaining = item.quantity - prior; return remaining > 0 && <fieldset key={item.productId} className="rounded-control border border-interactive p-3"><legend className="px-1">{item.sku} · up to {remaining} remaining</legend><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1">Physically received<input type="number" name={`received-${item.productId}`} min={0} max={remaining} defaultValue={0} className="min-h-11 rounded-control border border-muted bg-canvas px-3" /></label><label className="grid gap-1">Inspected sellable<input type="number" name={`sellable-${item.productId}`} min={0} max={remaining} defaultValue={0} className="min-h-11 rounded-control border border-muted bg-canvas px-3" /></label></div></fieldset>; })}
      <label className="grid gap-1">Inspection and return reason<textarea name="reason" required minLength={3} maxLength={1000} className="min-h-24 rounded-control border border-muted bg-canvas p-3" /></label>
      <button disabled={busy} className="min-h-11 rounded-control bg-accent px-5 font-semibold text-canvas disabled:opacity-50">Record inspected return</button>
    </form>}
    {error && <p role="alert" className="mt-4 text-error">{error}</p>}
    {feedback && <p role="status" className="mt-4 text-success">{feedback}</p>}
  </section>;
}
