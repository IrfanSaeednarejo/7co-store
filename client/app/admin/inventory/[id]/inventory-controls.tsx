"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  ApiErrorSchema,
  InventoryActionResponseSchema,
  InventoryReservationsResponseSchema,
  OpeningBalanceSchema,
  StockAdjustmentSchema,
  type InventoryRecord,
} from "@sevenco/shared";
import type { z } from "zod";
import { Button, StatusPanel } from "../../../../components/ui/primitives";

type Movement = z.infer<typeof InventoryActionResponseSchema>["data"]["movement"];
type Reservation = z.infer<typeof InventoryReservationsResponseSchema>["data"][number];
const field =
  "mt-1 min-h-11 w-full rounded-control border border-muted bg-surface px-3 text-primary";
export function InventoryControls({
  initial,
  initialHistory,
  historyPage,
  historyPages,
  historyError,
  initialReservations,
  reservationError,
  balanceMatchesAllocations,
  csrfToken,
}: {
  initial: InventoryRecord;
  initialHistory: Movement[];
  historyPage: number;
  historyPages: number;
  historyError: boolean;
  initialReservations: Reservation[];
  reservationError: boolean;
  balanceMatchesAllocations: boolean | null;
  csrfToken: string;
}) {
  const [record, setRecord] = useState(initial);
  const [history, setHistory] = useState(initialHistory);
  const [delta, setDelta] = useState(0);
  const [opening, setOpening] = useState(initial.legacyQuantity ?? 0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const last = useRef<{ signature: string; mutationId: string } | null>(null);
  const locked = useRef(false);
  const nextPhysical = record.reconciled ? record.physicalStock + delta : opening;
  const nextAvailable = nextPhysical - record.reservedStock;
  const valid =
    Number.isSafeInteger(nextPhysical) &&
    nextPhysical >= record.reservedStock &&
    Number.isSafeInteger(nextAvailable);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "").trim();
    const payload = record.reconciled
      ? { revision: record.revision, delta, type: String(form.get("type")), reason }
      : { revision: record.revision, physicalStock: opening, reason };
    const signature = JSON.stringify(payload);
    const mutationId =
      last.current?.signature === signature ? last.current.mutationId : crypto.randomUUID();
    last.current = { signature, mutationId };
    const parsed = record.reconciled
      ? StockAdjustmentSchema.safeParse({ ...payload, mutationId })
      : OpeningBalanceSchema.safeParse({ ...payload, mutationId });
    if (!parsed.success || !valid) {
      setError(
        parsed.success
          ? "Resulting physical stock must cover reservations."
          : (parsed.error.issues[0]?.message ?? "Check the adjustment."),
      );
      return;
    }
    locked.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/inventory/${record.id}/${record.reconciled ? "adjustments" : "opening"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
          body: JSON.stringify(parsed.data),
          signal: AbortSignal.timeout(20000),
        },
      );
      const json: unknown = await response.json();
      if (!response.ok) {
        const { error } = ApiErrorSchema.parse(json);
        setError(error.message);
        if (response.status === 409 && error.code === "INVENTORY_STALE")
          setMessage("Inventory changed in another session. Reload before adjusting.");
        return;
      }
      const { data } = InventoryActionResponseSchema.parse(json);
      setRecord(data.inventory);
      setHistory((old) => [
        data.movement,
        ...old.filter((m) => m.mutationId !== data.movement.mutationId),
      ]);
      setDelta(0);
      setMessage("Inventory saved and movement recorded.");
      last.current = null;
    } catch {
      setError("Couldn’t confirm the update. Retry with the same details.");
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return (
    <div className="mt-5 max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl">{record.name}</h1>
        <p className="text-secondary">
          SKU {record.sku} · {record.status.replaceAll("-", " ")}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Physical units", record.reconciled ? record.physicalStock : "Unverified"],
            ["Reserved units", record.reservedStock],
            ["Available units", record.availableStock],
            ["Revision", record.revision],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-card border border-interactive bg-surface p-3">
            <dt className="text-sm text-secondary">{label}</dt>
            <dd className="text-xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!record.reconciled && (
        <StatusPanel title="Opening stock needs verification">
          Previous recorded quantity: {record.legacyQuantity ?? "none"}. Count the physical units
          before confirming. Historical orders are not changed.
        </StatusPanel>
      )}
      <form
        onSubmit={submit}
        className="space-y-4 rounded-card border border-interactive bg-surface p-4"
        noValidate
      >
        <h2 className="text-lg font-semibold">
          {record.reconciled ? "Adjust physical stock" : "Confirm opening stock"}
        </h2>
        {record.reconciled ? (
          <>
            <label className="block text-sm">
              Adjustment amount (positive or negative)
              <input
                className={field}
                type="number"
                step="1"
                required
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value))}
              />
            </label>
            <label className="block text-sm">
              Type
              <select className={field} name="type" required>
                <option value="restock">Restock</option>
                <option value="manual-correction">Manual correction</option>
                <option value="damaged-removal">Damaged stock removal</option>
                <option value="other">Other authorized adjustment</option>
              </select>
            </label>
          </>
        ) : (
          <label className="block text-sm">
            Verified physical units
            <input
              className={field}
              type="number"
              min="0"
              step="1"
              required
              value={opening}
              onChange={(e) => setOpening(Number(e.target.value))}
            />
          </label>
        )}
        <label className="block text-sm">
          Reason
          <textarea
            className={`${field} min-h-24 p-3`}
            name="reason"
            minLength={3}
            maxLength={500}
            required
          />
        </label>
        <p role="status">
          Expected physical: {valid ? nextPhysical : "Invalid"} · Expected available:{" "}
          {valid ? nextAvailable : "Invalid"}
        </p>
        <Button type="submit" pending={pending} disabled={!valid || pending}>
          {record.reconciled ? "Apply adjustment" : "Confirm opening balance"}
        </Button>
        {message && (
          <p role="status" className="text-success">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
      </form>
      <section aria-labelledby="reservations-heading">
        <h2 id="reservations-heading" className="mb-3 text-lg font-semibold">
          Order allocations
        </h2>
        {reservationError ? (
          <StatusPanel title="Allocations unavailable" error>
            <Link href={`/admin/inventory/${record.id}`}>Retry</Link>
          </StatusPanel>
        ) : (
          <>
            {balanceMatchesAllocations === false && (
              <StatusPanel title="Allocation discrepancy" error>
                Recorded reserved units do not match active allocation records. Stop adjustments
                that depend on this balance and investigate the audit history.
              </StatusPanel>
            )}
            {!initialReservations.length ? (
              <p className="text-secondary">No recorded order allocations.</p>
            ) : (
              <ul className="space-y-2">
                {initialReservations.map((reservation) => (
                  <li
                    key={reservation.id}
                    className="rounded-card border border-interactive bg-surface p-3 text-sm"
                  >
                    <Link
                      href={`/admin/orders/${reservation.orderId}`}
                      className="text-accent underline"
                    >
                      {reservation.reference}
                    </Link>
                    <span className="ml-2">
                      {reservation.quantity} units · {reservation.status}
                    </span>
                    <p className="text-secondary">
                      Created{" "}
                      <time dateTime={reservation.createdAt}>
                        {new Date(reservation.createdAt).toLocaleString("en-PK")}
                      </time>
                      {reservation.releasedAt && (
                        <>
                          {" "}
                          · Released{" "}
                          <time dateTime={reservation.releasedAt}>
                            {new Date(reservation.releasedAt).toLocaleString("en-PK")}
                          </time>
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="mb-3 text-lg font-semibold">
          Movement history
        </h2>
        {historyError ? (
          <StatusPanel title="Movement history unavailable" error>
            <Link href={`/admin/inventory/${record.id}?historyPage=${historyPage}`}>Retry</Link>
          </StatusPanel>
        ) : !history.length ? (
          <p className="text-secondary">No committed movements yet.</p>
        ) : (
          <ol className="space-y-3">
            {history.map((m) => (
              <li key={m.id} className="rounded-card border border-interactive bg-surface p-3">
                <p className="font-medium">
                  {m.type.replaceAll("-", " ")} · {m.delta > 0 ? "+" : ""}
                  {m.delta} units
                </p>
                <p className="text-sm">
                  Physical {m.previousPhysical} → {m.physicalStock}; reserved {m.previousReserved} →{" "}
                  {m.reservedStock}
                </p>
                <p className="text-sm text-secondary">
                  {m.reason} · {m.actor.displayName} ·{" "}
                  <time dateTime={m.at}>{new Date(m.at).toLocaleString("en-PK")}</time> · revision{" "}
                  {m.revision}
                </p>
                {m.relatedReference && (
                  <p className="text-sm">Related order: {m.relatedReference}</p>
                )}
              </li>
            ))}
          </ol>
        )}
        {!historyError && historyPages > 1 && (
          <nav aria-label="Movement history pages" className="mt-4 flex gap-4">
            {historyPage > 1 && (
              <Link
                href={`/admin/inventory/${record.id}?historyPage=${historyPage - 1}`}
                className="text-accent underline"
              >
                Newer movements
              </Link>
            )}
            <span>
              Page {historyPage} of {historyPages}
            </span>
            {historyPage < historyPages && (
              <Link
                href={`/admin/inventory/${record.id}?historyPage=${historyPage + 1}`}
                className="text-accent underline"
              >
                Older movements
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
