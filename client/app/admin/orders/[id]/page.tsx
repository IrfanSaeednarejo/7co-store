import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { objectIdSchema, orderStatusLabels } from "@sevenco/shared";
import { readAdminSession } from "../../../../lib/admin-session";
import { adminLoginPath } from "../../../../lib/admin-path";
import { getAdminOrder } from "../../../../lib/admin-orders";
import { adminDate } from "../../../../lib/admin-order-display";
import { AdminWorkspace } from "../../../../components/admin/workspace";
import { AdminUnavailable, OrderStatus } from "../../../../components/admin/order-ui";
import { RetryAdmin } from "../../../../components/admin/retry";
import { Price, StatusPanel } from "../../../../components/ui/primitives";
import { OrderActions } from "./actions";

export const metadata: Metadata = { title: "Order request detail" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const target = adminLoginPath(`/admin/orders/${id}`);
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const detail = await getAdminOrder(id);
  if (detail.status === "signed-out") redirect(target);
  if (detail.status === "missing") notFound();
  if (detail.status !== "ready")
    return (
      <AdminWorkspace initial={session.session}>
        <h1 className="mb-5 font-serif text-3xl">Order request</h1>
        <StatusPanel title="Order detail couldn’t load" error>
          <RetryAdmin />
        </StatusPanel>
      </AdminWorkspace>
    );

  const { data: order } = detail.data;
  const history = [
    ...order.staffNotes.map((note) => ({ ...note, label: "Staff note" })),
    ...order.statusHistory.map((entry) => ({
      ...entry,
      label: `${orderStatusLabels[entry.from]} → ${orderStatusLabels[entry.to]}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const address = [
    order.delivery.addressLine1,
    order.delivery.addressLine2,
    order.delivery.city,
    order.delivery.region,
    order.delivery.postalCode,
    order.delivery.country,
  ].filter(Boolean);
  return (
    <AdminWorkspace initial={session.session}>
      <Link
        href="/admin/orders"
        className="mb-3 inline-flex min-h-11 items-center text-sm text-accent hover:underline"
      >
        Back to order requests
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl">Order request</h1>
          <p className="mt-2 select-all font-mono text-sm [overflow-wrap:anywhere]">
            {order.reference}
          </p>
          <p className="mt-2 text-sm text-secondary">
            Submitted <time dateTime={order.submittedAt}>{adminDate(order.submittedAt)}</time>
          </p>
        </div>
        <OrderStatus status={order.status} />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <section
            aria-labelledby="contact-title"
            className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
          >
            <h2 id="contact-title" className="mb-4 text-lg font-semibold">
              Customer and delivery
            </h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <dt className="text-secondary">Contact</dt>
                <dd>{order.customer.fullName}</dd>
                <dd className="[overflow-wrap:anywhere]">{order.customer.email}</dd>
                <dd>{order.customer.phone}</dd>
              </div>
              <div className="min-w-0 space-y-1">
                <dt className="text-secondary">Delivery address</dt>
                <dd className="[overflow-wrap:anywhere]">
                  {address.map((line, index) => (
                    <span className="block" key={index}>
                      {line}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
            {order.customerNote && (
              <div className="mt-4 border-t border-interactive pt-4">
                <h3 className="mb-2 text-sm font-semibold">Customer note</h3>
                <p className="whitespace-pre-wrap text-sm text-secondary [overflow-wrap:anywhere]">
                  {order.customerNote}
                </p>
              </div>
            )}
          </section>
          <section
            aria-labelledby="items-title"
            className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
          >
            <h2 id="items-title" className="mb-3 text-lg font-semibold">
              Requested watches
            </h2>
            <ul className="divide-y divide-interactive">
              {order.items.map(({ name, sku, quantity, pricePaisa }, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="font-medium">
                      {name} × {quantity}
                    </p>
                    <p className="text-sm text-secondary">
                      {sku} · <Price paisa={pricePaisa} /> each
                    </p>
                  </div>
                  <p>
                    <Price paisa={BigInt(pricePaisa) * BigInt(quantity)} />
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-interactive pt-4 font-semibold">
              <span>Merchandise subtotal</span>
              <Price paisa={order.subtotalPaisa} />
            </p>
            {order.deliveryFeePaisa === null ? (
              <p className="mt-2 text-sm text-secondary">
                Delivery charges were not recorded for this historical request.
              </p>
            ) : (
              <>
                <p className="mt-2 flex justify-between gap-2">
                  <span>Delivery charges</span>
                  <span>
                    {order.deliveryFeePaisa === 0 ? (
                      "Free"
                    ) : (
                      <Price paisa={order.deliveryFeePaisa} />
                    )}
                  </span>
                </p>
                <p className="mt-2 flex justify-between gap-2 font-semibold">
                  <span>Accepted order total</span>
                  <Price paisa={order.totalPaisa} />
                </p>
                <p className="mt-2 text-sm text-secondary">
                  {order.currency} ·{" "}
                  {order.taxInclusive ? "Product prices include tax" : "Tax treatment not recorded"}{" "}
                  · Delivery policy revision {order.deliveryPolicyRevision ?? "not recorded"}
                </p>
              </>
            )}
          </section>
        </div>
        <div className="min-w-0 space-y-6">
          <OrderActions
            id={id}
            current={order.status}
            reservationManaged={order.reservationManaged}
            reservationStatus={order.reservationStatus}
            csrfToken={session.session.csrfToken}
          />
          {order.shipmentId ? <Link href={`/admin/shipments/${order.shipmentId}`} className="inline-flex min-h-11 items-center text-accent underline">Manage shipment: {order.shipmentStatus}</Link>
            : order.status === "confirmed" && order.reservationManaged && order.reservationStatus === "active"
              ? <Link href={`/admin/shipments/new?order=${id}`} className="inline-flex min-h-11 items-center text-accent underline">Prepare shipment</Link>
              : null}
          <section
            aria-labelledby="allocation-title"
            className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
          >
            <h2 id="allocation-title" className="mb-3 text-lg font-semibold">
              Stock allocation
            </h2>
            <p className="mb-3 text-sm">
              {order.reservationStatus === "legacy"
                ? "Legacy request: no reservation was recorded. Cancellation does not release stock."
                : order.reservationStatus === "active"
                  ? "Active reservations remain allocated during review and confirmation."
                  : order.reservationStatus === "released"
                    ? "Reservations were released on cancellation."
                    : order.reservationStatus === "consumed"
                      ? "Reservations were consumed at dispatch. Physical stock was reduced."
                    : "Reservation records need staff investigation before further processing."}
            </p>
            {order.reservations.length > 0 && (
              <ul className="space-y-3">
                {order.reservations.map((allocation) => (
                  <li key={allocation.id} className="border-t border-interactive pt-3 text-sm">
                    <Link
                      href={`/admin/inventory/${allocation.productId}`}
                      className="text-accent underline"
                    >
                      {allocation.sku}
                    </Link>{" "}
                    · {allocation.quantity} units · {allocation.status}
                    <p className="text-secondary">
                      Allocated{" "}
                      <time dateTime={allocation.createdAt}>{adminDate(allocation.createdAt)}</time>
                      {allocation.releasedAt && (
                        <>
                          {" "}
                          · Released{" "}
                          <time dateTime={allocation.releasedAt}>
                            {adminDate(allocation.releasedAt)}
                          </time>
                        </>
                      )}
                      {allocation.consumedAt && (
                        <> · Dispatched <time dateTime={allocation.consumedAt}>{adminDate(allocation.consumedAt)}</time></>
                      )}
                    </p>
                    {allocation.releaseReason && <p>Release reason: {allocation.releaseReason}</p>}
                    <p className="break-all font-mono text-xs text-secondary">
                      Movement:{" "}
                      {allocation.status === "consumed"
                        ? allocation.consumeMutationId
                        : allocation.status === "released"
                        ? allocation.releaseMutationId
                        : allocation.createdMutationId}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section
            aria-labelledby="history-title"
            className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
          >
            <h2 id="history-title" className="mb-3 text-lg font-semibold">
              Staff notes and history
            </h2>
            {history.length ? (
              <ol className="divide-y divide-interactive">
                {history.map(({ at, actor, id, label, note }) => (
                  <li key={`${label}-${id}`} className="py-3 first:pt-0">
                    <p className="font-medium">{label}</p>
                    <p className="mt-1 text-sm text-secondary [overflow-wrap:anywhere]">
                      {actor.displayName} · <time dateTime={at}>{adminDate(at)}</time>
                    </p>
                    {note && (
                      <p className="mt-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                        {note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-secondary">No staff activity yet.</p>
            )}
          </section>
        </div>
      </div>
    </AdminWorkspace>
  );
}
