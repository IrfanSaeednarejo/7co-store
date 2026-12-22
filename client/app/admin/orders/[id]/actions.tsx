"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import {
  ApiErrorSchema,
  OrderStatusSchema,
  orderStatusLabels,
  orderTransitions,
  type OrderStatus,
} from "@sevenco/shared";
import { Button } from "../../../../components/ui/primitives";
import { Dialog } from "../../../../components/ui/dialog";
import { adminLoginPath } from "../../../../lib/admin-path";

type Kind = "status" | "notes";
const area = "min-h-24 w-full rounded-control border border-muted bg-canvas p-3 text-primary";
type Attempt = { signature: string; mutationId: string };

export function OrderActions({
  id,
  current,
  reservationManaged,
  reservationStatus,
  csrfToken,
}: {
  id: string;
  current: OrderStatus;
  reservationManaged: boolean;
  reservationStatus: "legacy" | "active" | "released" | "consumed" | "discrepancy";
  csrfToken: string;
}) {
  const router = useRouter();
  const statusId = useId();
  const attempts = useRef<Partial<Record<Kind, Attempt>>>({});
  const locked = useRef(false);
  const [request, setRequest] = useState<Kind>();
  const [updating, refresh] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<Kind, string>>>({});
  const [feedback, setFeedback] = useState("");
  const next = orderTransitions[current].filter(
    (status) =>
      !(reservationManaged && status === "fulfilled") && reservationStatus !== "discrepancy" && reservationStatus !== "consumed",
  );
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | undefined>(next[0]);
  const busy = Boolean(request) || updating;

  async function send(event: FormEvent<HTMLFormElement>, kind: Kind) {
    event.preventDefault();
    if (locked.current || updating) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const note = String(fields.get("note") ?? "").trim();
    const nextStatus = OrderStatusSchema.safeParse(fields.get("to"));
    if (kind === "notes" && !note) {
      setErrors((previous) => ({ ...previous, notes: "Enter a staff note." }));
      return;
    }
    if (kind === "status" && (!nextStatus.success || !next.includes(nextStatus.data))) {
      setErrors((previous) => ({ ...previous, status: "Choose a permitted status." }));
      return;
    }
    if (
      kind === "status" &&
      nextStatus.success &&
      nextStatus.data === "cancelled" &&
      note.length < 3
    ) {
      setErrors((previous) => ({
        ...previous,
        status: "Enter a cancellation reason of at least 3 characters.",
      }));
      return;
    }

    const payload = kind === "status" ? { from: current, to: nextStatus.data, note } : { note };
    const signature = JSON.stringify(payload);
    const existing = attempts.current[kind];
    const mutationId =
      existing?.signature === signature ? existing.mutationId : crypto.randomUUID();
    attempts.current[kind] = { signature, mutationId };
    locked.current = true;
    setRequest(kind);
    setErrors((previous) => ({ ...previous, [kind]: undefined }));
    setFeedback("");

    try {
      const response = await fetch(`/api/admin/orders/${id}/${kind}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ ...payload, mutationId }),
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 401) {
        window.location.replace(adminLoginPath(`/admin/orders/${id}`));
        return;
      }
      if (!response.ok) {
        const parsed = ApiErrorSchema.safeParse(await response.json());
        setErrors((previous) => ({
          ...previous,
          [kind]: parsed.success
            ? parsed.data.error.message
            : "Couldn’t save the change. Try again.",
        }));
        if (response.status === 409) refresh(() => router.refresh());
        return;
      }
      delete attempts.current[kind];
      form.reset();
      form.closest("dialog")?.close();
      setFeedback(kind === "status" ? "Status updated." : "Staff note saved.");
      refresh(() => router.refresh());
    } catch {
      setErrors((previous) => ({
        ...previous,
        [kind]: "Couldn’t confirm the change. Retry with the same details.",
      }));
    } finally {
      setRequest(undefined);
      locked.current = false;
    }
  }

  return (
    <section
      aria-labelledby="process-title"
      className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
    >
      <h2 id="process-title" className="mb-4 text-lg font-semibold">
        Process order
      </h2>
      {next.length ? (
        <Dialog trigger="Change status" title="Confirm status change">
          <form
            method="post"
            onSubmit={(event) => void send(event, "status")}
            className="space-y-4"
          >
            <p className="text-sm text-secondary">Current status: {orderStatusLabels[current]}</p>
            <div className="space-y-2 text-sm font-medium">
              <label htmlFor={statusId} className="block">
                Next status
              </label>
              <select
                id={statusId}
                key={current}
                name="to"
                onChange={(event) => setSelectedStatus(OrderStatusSchema.parse(event.target.value))}
                required
                className="min-h-11 w-full rounded-control border border-muted bg-canvas px-3"
              >
                {next.map((status) => (
                  <option key={status} value={status}>
                    {orderStatusLabels[status]}
                  </option>
                ))}
              </select>
            </div>
            <label className="block space-y-2 text-sm font-medium">
              <span>
                {selectedStatus === "cancelled"
                  ? "Cancellation reason (required)"
                  : "Reason (optional)"}
              </span>
              <textarea
                name="note"
                maxLength={1000}
                minLength={selectedStatus === "cancelled" ? 3 : undefined}
                required={selectedStatus === "cancelled"}
                className={area}
                readOnly={busy}
              />
            </label>
            {selectedStatus === "cancelled" && (
              <p className="text-sm text-warning">
                Cancelling this{" "}
                {reservationManaged
                  ? "order releases its reserved stock without changing physical units"
                  : "legacy order does not change inventory"}
                .
              </p>
            )}
            {errors.status && (
              <p role="alert" className="text-sm text-error">
                {errors.status}
              </p>
            )}
            <Button type="submit" disabled={busy} pending={request === "status"}>
              Confirm change
            </Button>
          </form>
        </Dialog>
      ) : (
        <p className="text-sm text-secondary">This request has reached its final status.</p>
      )}
      <form
        method="post"
        onSubmit={(event) => void send(event, "notes")}
        className="mt-6 space-y-3 border-t border-interactive pt-5"
      >
        <label className="block space-y-2 text-sm font-medium">
          <span>Staff note</span>
          <textarea name="note" required maxLength={1000} readOnly={busy} className={area} />
        </label>
        {errors.notes && (
          <p role="alert" className="text-sm text-error">
            {errors.notes}
          </p>
        )}
        <Button type="submit" variant="secondary" disabled={busy} pending={request === "notes"}>
          Save note
        </Button>
      </form>
      <p role="status" className="mt-3 text-sm text-success empty:mt-0">
        {feedback}
      </p>
    </section>
  );
}
