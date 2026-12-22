import { Router, type ErrorRequestHandler } from "express";
import { createHash, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import {
  AdminNoteCreateSchema,
  AdminOrdersQuerySchema,
  AdminStatusUpdateSchema,
  objectIdSchema,
  OrderStatusSchema,
  orderTransitions,
  type AdminSessionView,
  type OrderStatus,
} from "@sevenco/shared";
import type { z } from "zod";
import { HttpError, type FieldErrors } from "../errors/http-error.js";
import { logger } from "../lib/logger.js";
import { OrderRequest } from "../models/order-request.js";
import { Product } from "../models/catalog.js";
import { InventoryReservation } from "../models/inventory-reservation.js";
import { InventoryMovement } from "../models/inventory-movement.js";
import { Shipment } from "../models/shipment.js";

export const adminOrdersRouter = Router();
const noOrder = () => new HttpError(404, "ADMIN_ORDER_NOT_FOUND", "Order request not found.");
const conflict = () =>
  new HttpError(
    409,
    "ADMIN_ORDER_CONFLICT",
    "The order changed. Review the current status and try again.",
  );
const detailFields =
  "reference status submittedAt reservationManaged currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa items +customer +delivery +customerNote +staffNotes +statusHistory";

function validate<S extends z.ZodType>(schema: S, value: unknown, status = 422): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: FieldErrors = {};
  for (const issue of result.error.issues) {
    (fields[issue.path.join(".") || "_form"] ??= []).push(issue.message);
  }
  throw new HttpError(status, "INVALID_ADMIN_ORDER_INPUT", "Check the highlighted fields.", fields);
}

function orderId(value: unknown) {
  const parsed = objectIdSchema.safeParse(value);
  if (!parsed.success) throw noOrder();
  return parsed.data;
}

const readDetails = (id: string) =>
  OrderRequest.findById(id).select(detailFields).lean().maxTimeMS(5000);
type OrderDetails = NonNullable<Awaited<ReturnType<typeof readDetails>>>;

function summary(
  doc: Pick<
    OrderDetails,
    | "_id"
    | "reference"
    | "status"
    | "submittedAt"
    | "customer"
    | "items"
    | "currency"
    | "totalPaisa"
    | "reservationManaged"
  >,
) {
  return {
    id: doc._id.toHexString(),
    reference: doc.reference,
    status: doc.status,
    submittedAt: doc.submittedAt,
    customerName: doc.customer.fullName,
    itemCount: doc.items.length,
    totalPaisa: doc.totalPaisa,
    currency: doc.currency,
    reservationManaged: doc.reservationManaged === true,
    pendingAgeMinutes: ["new", "reviewed", "confirmed"].includes(doc.status)
      ? Math.max(0, Math.floor((Date.now() - new Date(doc.submittedAt).getTime()) / 60000))
      : null,
  };
}
async function toDetails(doc: OrderDetails) {
  const shipment = doc.reservationManaged ? await Shipment.findOne({ orderId: doc._id }).select("_id status").lean() : null;
  const allocations = doc.reservationManaged
    ? await InventoryReservation.find({ orderId: doc._id })
        .sort({ productId: 1 })
        .lean()
        .maxTimeMS(5000)
    : [];
  const reservationStatus = !doc.reservationManaged
    ? "legacy"
    : allocations.length !== doc.items.length
      ? "discrepancy"
      : doc.status === "cancelled"
        ? allocations.every((record) => record.status === "released")
          ? "released"
          : "discrepancy"
        : doc.status === "fulfilled"
          ? allocations.every((record) => record.status === "consumed")
            ? "consumed"
            : "discrepancy"
          : allocations.every((record) => record.status === "consumed")
            ? "consumed"
            : allocations.every((record) => record.status === "active")
          ? "active"
          : "discrepancy";
  return {
    ...summary(doc),
    shipmentId: shipment?._id.toString() ?? null,
    shipmentStatus: shipment?.status ?? null,
    reservationStatus,
    reservations: allocations.map((record) => ({
      id: record._id.toHexString(),
      productId: record.productId.toHexString(),
      sku: record.sku,
      quantity: record.quantity,
      status: record.status,
      createdAt: record.createdAt.toISOString(),
      createdMutationId: record.createdMutationId,
      releasedAt: record.releasedAt?.toISOString() ?? null,
      releaseMutationId: record.releaseMutationId ?? null,
      releaseReason: record.releaseReason ?? null,
      consumedAt: record.consumedAt?.toISOString() ?? null,
      consumeMutationId: record.consumeMutationId ?? null,
    })),
    subtotalPaisa: doc.subtotalPaisa ?? doc.totalPaisa,
    deliveryFeePaisa: doc.deliveryFeePaisa ?? null,
    deliveryPolicyRevision: doc.deliveryPolicyRevision ?? null,
    taxInclusive: doc.taxInclusive ?? null,
    customer: doc.customer,
    delivery: doc.delivery,
    customerNote: doc.customerNote,
    items: doc.items.map(({ name, sku, quantity, pricePaisa }) => ({
      name,
      sku,
      quantity,
      pricePaisa,
    })),
    staffNotes: (doc.staffNotes ?? []).map(({ id, actor, at, note }) => ({ id, actor, at, note })),
    statusHistory: (doc.statusHistory ?? []).map(({ id, actor, at, note, from, to }) => ({
      id,
      actor,
      at,
      note,
      from,
      to,
    })),
  };
}
function changedBy(session: AdminSessionView) {
  return { id: session.admin.id, displayName: session.admin.displayName };
}

adminOrdersRouter.get("/dashboard", async (_request, response) => {
  const counts: Record<OrderStatus, number> = {
    new: 0,
    reviewed: 0,
    confirmed: 0,
    fulfilled: 0,
    cancelled: 0,
  };
  const totals = await OrderRequest.aggregate<{ _id: OrderStatus; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]).option({ maxTimeMS: 5000 });
  for (const { _id, count } of totals) {
    if (OrderStatusSchema.safeParse(_id).success) counts[_id] = count;
  }
  response.json({ data: counts });
});

adminOrdersRouter.get("/orders", async (request, response) => {
  const { q, status, from, to, page, pageSize, sort } = validate(
    AdminOrdersQuerySchema,
    request.query,
    400,
  );
  // PKT has a fixed UTC+05:00 offset for the supported order dates.
  const date = (day: string) => new Date(`${day}T00:00:00+05:00`).getTime();
  const match = {
    ...(q ? { reference: { $regex: `^${q}` } } : {}),
    ...(status ? { status } : {}),
    ...(from || to
      ? {
          submittedAt: {
            ...(from ? { $gte: new Date(date(from)) } : {}),
            ...(to ? { $lt: new Date(date(to) + 86400000) } : {}),
          },
        }
      : {}),
  };
  const totalItems = await OrderRequest.countDocuments(match).maxTimeMS(5000);
  const totalPages = Math.ceil(totalItems / pageSize);
  const effectivePage = Math.min(page, Math.max(1, totalPages));
  const direction = sort === "oldest" ? 1 : -1;
  const orders = await OrderRequest.find(match)
    .select(
      "reference status submittedAt reservationManaged currency totalPaisa items.name +customer",
    )
    .sort({ submittedAt: direction, _id: direction })
    .skip((effectivePage - 1) * pageSize)
    .limit(pageSize)
    .lean()
    .maxTimeMS(5000);
  response.json({
    data: orders.map(summary),
    meta: { page: effectivePage, pageSize, totalItems, totalPages },
  });
});

adminOrdersRouter.get("/orders/:id", async (request, response) => {
  const doc = await readDetails(orderId(request.params.id));
  if (!doc) throw noOrder();
  response.json({ data: await toDetails(doc) });
});

adminOrdersRouter.patch("/orders/:id/status", async (request, response) => {
  const id = orderId(request.params.id);
  const { mutationId, from, to, note } = validate(AdminStatusUpdateSchema, request.body);
  const actor = changedBy(response.locals.adminSession);
  if (!orderTransitions[from].includes(to)) {
    throw new HttpError(409, "ADMIN_TRANSITION_NOT_ALLOWED", "This status change isn’t allowed.");
  }
  const event = { id: mutationId, from, to, note: note || undefined, actor, at: new Date() };
  if (to === "cancelled") {
    const operationIds = new Map<string, string>();
    try {
      await Promise.all([InventoryReservation.init(), InventoryMovement.init()]);
      await mongoose.connection.transaction(async (session) => {
        const order = await OrderRequest.findById(id).select(detailFields).session(session).lean();
        if (!order) throw noOrder();
        if (order.status !== from) throw conflict();
        const preparation = await Shipment.findOne({ orderId: order._id }).session(session);
        if (preparation && preparation.status !== "preparing") throw conflict();
        if (order.reservationManaged) {
          const allocations = await InventoryReservation.find({ orderId: order._id })
            .sort({ productId: 1 })
            .session(session)
            .lean();
          if (
            allocations.length !== order.items.length ||
            allocations.some((row) => row.status !== "active")
          )
            throw new HttpError(
              409,
              "RESERVATION_DISCREPANCY",
              "Reservations need staff review before cancellation.",
            );
          for (const allocation of allocations) {
            const product = await Product.findById(allocation.productId).session(session).lean();
            const physical = product?.inventory?.physicalStock;
            const reserved = product?.inventory?.reservedStock;
            const revision = product?.inventory?.revision;
            if (
              !product ||
              !Number.isSafeInteger(physical) ||
              !Number.isSafeInteger(reserved) ||
              !Number.isSafeInteger(revision) ||
              (reserved ?? 0) < allocation.quantity ||
              (physical ?? -1) < (reserved ?? 0)
            )
              throw new HttpError(
                409,
                "RESERVATION_DISCREPANCY",
                "Reservations need staff review before cancellation.",
              );
            const active = await InventoryReservation.aggregate<{ quantity: number }>([
              { $match: { productId: product._id, status: "active" } },
              { $group: { _id: null, quantity: { $sum: "$quantity" } } },
            ]).session(session);
            if ((active[0]?.quantity ?? 0) !== reserved)
              throw new HttpError(
                409,
                "RESERVATION_DISCREPANCY",
                "Reservations need staff review before cancellation.",
              );
            const nextRevision = revision! + 1;
            if (!Number.isSafeInteger(nextRevision))
              throw new HttpError(
                409,
                "RESERVATION_DISCREPANCY",
                "Inventory revision limit reached.",
              );
            const changed = await Product.findOneAndUpdate(
              {
                _id: product._id,
                "inventory.revision": revision,
                "inventory.reservedStock": reserved,
                "inventory.reconciledAt": { $exists: true },
                $expr: { $gte: ["$inventory.reservedStock", allocation.quantity] },
              },
              {
                $inc: {
                  "inventory.reservedStock": -allocation.quantity,
                  "inventory.revision": 1,
                  __v: 1,
                },
                $set: { "inventory.lastAdjustmentAt": event.at },
              },
              { session, runValidators: true, returnDocument: "after" },
            ).lean();
            if (!changed) throw conflict();
            const productId = product._id.toHexString();
            const lineMutationId = operationIds.get(productId) ?? randomUUID();
            operationIds.set(productId, lineMutationId);
            const released = await InventoryReservation.findOneAndUpdate(
              { _id: allocation._id, status: "active" },
              {
                $set: {
                  status: "released",
                  releasedAt: event.at,
                  releaseMutationId: lineMutationId,
                  releaseReason: note,
                },
              },
              { session, returnDocument: "after", runValidators: true },
            );
            if (!released) throw conflict();
            await InventoryMovement.create(
              [
                {
                  productId: product._id,
                  sku: allocation.sku,
                  mutationId: lineMutationId,
                  requestHash: createHash("sha256")
                    .update(`${mutationId}:${allocation._id.toHexString()}:release`)
                    .digest("hex"),
                  type: "release" as const,
                  previousPhysical: physical!,
                  physicalStock: physical!,
                  previousReserved: reserved!,
                  reservedStock: reserved! - allocation.quantity,
                  delta: -allocation.quantity,
                  reason: note!,
                  actor: { id: actor.id, displayName: actor.displayName, source: "staff" },
                  at: event.at,
                  revision: nextRevision,
                  relatedReference: order.reference,
                  relatedReservationId: allocation._id,
                },
              ],
              { session },
            );
          }
        }
        const changed = await OrderRequest.updateOne(
          { _id: id, status: from, "statusHistory.id": { $ne: mutationId } },
          { $set: { status: "cancelled" }, $push: { statusHistory: event } },
          { session, runValidators: true },
        );
        if (changed.modifiedCount !== 1) throw conflict();
        if (preparation) {
          const closed = await Shipment.updateOne(
            { _id: preparation._id, status: "preparing", revision: preparation.revision },
            { $set: { status: "cancelled" }, $inc: { revision: 1 }, $push: { events: {
              mutationId, requestHash: createHash("sha256").update(`${mutationId}:cancel-preparation`).digest("hex"),
              from: "preparing", to: "cancelled", actor, at: event.at,
            } } },
            { session, runValidators: true },
          );
          if (closed.modifiedCount !== 1) throw conflict();
        }
      });
      const latest = await readDetails(id);
      if (!latest) throw noOrder();
      response.json({ data: await toDetails(latest) });
      return;
    } catch (error) {
      const latest = await readDetails(id);
      const prior = latest?.statusHistory?.find(({ id: eventId }) => eventId === mutationId);
      if (
        latest &&
        prior &&
        prior.actor.id === actor.id &&
        prior.from === from &&
        prior.to === to &&
        prior.note === event.note
      ) {
        response.json({ data: await toDetails(latest) });
        return;
      }
      if (error instanceof HttpError) throw error;
      throw new HttpError(
        503,
        "ADMIN_ORDER_UNAVAILABLE",
        "Cancellation could not be confirmed. Retry with the same details.",
      );
    }
  }
  const before = await readDetails(id);
  if (!before) throw noOrder();
  if (before.reservationManaged && to === "fulfilled")
    throw new HttpError(
      409,
      "DISPATCH_NOT_AVAILABLE",
      "Dispatch and fulfillment are not available for reserved orders yet.",
    );
  const changed = await OrderRequest.findOneAndUpdate(
    { _id: id, status: from, "statusHistory.id": { $ne: mutationId } },
    { $set: { status: to }, $push: { statusHistory: event } },
    { returnDocument: "after", runValidators: true },
  )
    .select(detailFields)
    .lean()
    .maxTimeMS(5000);
  if (changed) {
    response.json({ data: await toDetails(changed) });
    return;
  }
  const latest = await readDetails(id);
  if (!latest) throw noOrder();
  const prior = latest.statusHistory?.find(({ id: eventId }) => eventId === mutationId);
  if (
    prior &&
    prior.actor.id === actor.id &&
    prior.from === from &&
    prior.to === to &&
    prior.note === event.note
  ) {
    response.json({ data: await toDetails(latest) });
    return;
  }
  throw conflict();
});

adminOrdersRouter.patch("/orders/:id/notes", async (request, response) => {
  const id = orderId(request.params.id);
  const { mutationId, note } = validate(AdminNoteCreateSchema, request.body);
  const actor = changedBy(response.locals.adminSession);
  const changed = await OrderRequest.findOneAndUpdate(
    { _id: id, "staffNotes.id": { $ne: mutationId } },
    { $push: { staffNotes: { id: mutationId, note, actor, at: new Date() } } },
    { returnDocument: "after", runValidators: true },
  )
    .select(detailFields)
    .lean()
    .maxTimeMS(5000);
  if (changed) {
    response.json({ data: await toDetails(changed) });
    return;
  }
  const latest = await readDetails(id);
  if (!latest) throw noOrder();
  const prior = latest.staffNotes?.find(({ id: noteId }) => noteId === mutationId);
  if (prior?.actor.id === actor.id && prior.note === note) {
    response.json({ data: await toDetails(latest) });
    return;
  }
  throw conflict();
});

const keepOrderErrorsPrivate: ErrorRequestHandler = (error: unknown, request, _response, next) => {
  if (error instanceof HttpError) {
    next(error);
    return;
  }
  logger.error(
    { requestId: request.id, type: error instanceof Error ? error.name : "Unknown" },
    "Admin order operation failed",
  );
  next(
    new HttpError(503, "ADMIN_ORDERS_UNAVAILABLE", "Order requests are temporarily unavailable."),
  );
};
adminOrdersRouter.use(keepOrderErrorsPrivate);
