"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  AdminDeliveryPolicyResponseSchema,
  ApiErrorSchema,
  type DeliveryQuote,
} from "@sevenco/shared";
import { Button, Price, StatusPanel } from "../../../../components/ui/primitives";

type Policy = DeliveryQuote & { updatedAt: string; updatedBy: string };
const money = (value: string) => {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return NaN;
  const paisa = BigInt(match[1] ?? "0") * BigInt(100) + BigInt((match[2] ?? "").padEnd(2, "0"));
  return paisa <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(paisa) : NaN;
};
export function DeliverySettings({
  initial,
  csrfToken,
}: {
  initial: Policy | null | undefined;
  csrfToken: string;
}) {
  const [policy, setPolicy] = useState(initial);
  const [fee, setFee] = useState(initial ? (initial.deliveryFeePaisa / 100).toFixed(2) : "250.00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [stale, setStale] = useState(false);
  const mutation = useRef<string | undefined>(undefined);
  const amount = money(fee);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (policy && (!Number.isSafeInteger(amount) || amount < 0)) {
      setError("Enter a valid amount in PKR with at most two decimal places.");
      return;
    }
    if (!reason.trim()) {
      setError("Enter a reason for the change.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    const key = mutation.current ?? crypto.randomUUID();
    mutation.current = key;
    try {
      const response = await fetch(
        policy ? "/api/admin/delivery-policy" : "/api/admin/delivery-policy/initialize",
        {
          method: policy ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
          body: JSON.stringify(
            policy
              ? {
                  mutationId: key,
                  expectedRevision: policy.revision,
                  deliveryFeePaisa: amount,
                  reason: reason.trim(),
                }
              : { mutationId: key, reason: reason.trim() },
          ),
          signal: AbortSignal.timeout(20000),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const { error: problem } = ApiErrorSchema.parse(result);
        setError(problem.message);
        if (response.status === 409) {
          mutation.current = undefined;
          setStale(true);
        }
        return;
      }
      const next = AdminDeliveryPolicyResponseSchema.parse(result).data;
      if (next) {
        setPolicy(next);
        setFee((next.deliveryFeePaisa / 100).toFixed(2));
      }
      setReason("");
      mutation.current = undefined;
      setStale(false);
      setSuccess("Delivery pricing saved. Existing accepted orders keep their original totals.");
    } catch {
      setError("Couldn’t confirm the change. Retry with the same details.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="max-w-2xl rounded-card border border-interactive bg-surface p-5">
      {policy === undefined ? (
        <StatusPanel title="Delivery settings unavailable" error>
          <Button variant="secondary" onClick={() => location.reload()}>
            Retry
          </Button>
        </StatusPanel>
      ) : (
        <>
          {policy ? (
            <dl className="mb-5 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-secondary">Current delivery fee</dt>
                <dd>
                  <Price paisa={policy.deliveryFeePaisa} />
                </dd>
              </div>
              <div>
                <dt className="text-secondary">Delivery area</dt>
                <dd>{policy.supportedCountry} nationwide</dd>
              </div>
              <div>
                <dt className="text-secondary">Tax treatment</dt>
                <dd>Product prices include tax</dd>
              </div>
              <div>
                <dt className="text-secondary">Last updated</dt>
                <dd>
                  <time dateTime={policy.updatedAt}>
                    {new Date(policy.updatedAt).toLocaleString("en-PK")}
                  </time>
                </dd>
              </div>
            </dl>
          ) : (
            <StatusPanel title="Delivery policy needs initialization">
              Staff must initialize the approved PKR 250 charge before checkout can accept requests.
            </StatusPanel>
          )}
          <form onSubmit={save} className="space-y-4">
            <label className="block text-sm font-medium">
              Delivery fee (PKR)
              <input
                value={fee}
                onChange={(event) => {
                  setFee(event.target.value);
                  mutation.current = undefined;
                }}
                disabled={!policy || busy}
                inputMode="decimal"
                className="mt-1 block min-h-11 w-full rounded-control border border-muted bg-surface px-3 text-primary"
              />
            </label>
            <label className="block text-sm font-medium">
              Change reason
              <textarea
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  mutation.current = undefined;
                }}
                maxLength={500}
                required
                disabled={busy}
                className="mt-1 block w-full rounded-control border border-muted bg-surface p-3 text-primary"
              />
            </label>
            {policy &&
              Number.isSafeInteger(amount) &&
              amount >= 0 &&
              amount <= Number.MAX_SAFE_INTEGER - 900000 && (
                <p className="text-sm">
                  Example: <Price paisa={900000} /> merchandise + <Price paisa={amount} /> delivery
                  = <Price paisa={900000 + amount} /> total.
                </p>
              )}
            <Button type="submit" pending={busy}>
              {policy ? "Save delivery fee" : "Initialize approved delivery fee"}
            </Button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm text-error">
              {error}
            </p>
          )}
          {stale && (
            <Button variant="secondary" onClick={() => location.reload()}>
              Reload current fee
            </Button>
          )}
          {success && (
            <p role="status" className="mt-3 text-sm text-success">
              {success}
            </p>
          )}
        </>
      )}
    </section>
  );
}
