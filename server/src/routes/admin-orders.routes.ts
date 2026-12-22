import { Router, type ErrorRequestHandler } from "express";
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

export const adminOrdersRouter = Router();
const noOrder = () => new HttpError(404, "ADMIN_ORDER_NOT_FOUND", "Order request not found.");
const conflict = () =>
  new HttpError(
    409,
    "ADMIN_ORDER_CONFLICT",
    "The order changed. Review the current status and try again.",
  );
const detailFields =
  "reference status submittedAt currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa items +customer +delivery +customerNote +staffNotes +statusHistory";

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
  };
}
function toDetails(doc: OrderDetails) {
  return {
    ...summary(doc),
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
    .select("reference status submittedAt currency totalPaisa items.name +customer")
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
  response.json({ data: toDetails(doc) });
});

adminOrdersRouter.patch("/orders/:id/status", async (request, response) => {
  const id = orderId(request.params.id);
  const { mutationId, from, to, note } = validate(AdminStatusUpdateSchema, request.body);
  const actor = changedBy(response.locals.adminSession);
  if (!orderTransitions[from].includes(to)) {
    throw new HttpError(409, "ADMIN_TRANSITION_NOT_ALLOWED", "This status change isn’t allowed.");
  }
  const event = { id: mutationId, from, to, note: note || undefined, actor, at: new Date() };
  const changed = await OrderRequest.findOneAndUpdate(
    { _id: id, status: from, "statusHistory.id": { $ne: mutationId } },
    { $set: { status: to }, $push: { statusHistory: event } },
    { returnDocument: "after", runValidators: true },
  )
    .select(detailFields)
    .lean()
    .maxTimeMS(5000);
  if (changed) {
    response.json({ data: toDetails(changed) });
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
    response.json({ data: toDetails(latest) });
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
    response.json({ data: toDetails(changed) });
    return;
  }
  const latest = await readDetails(id);
  if (!latest) throw noOrder();
  const prior = latest.staffNotes?.find(({ id: noteId }) => noteId === mutationId);
  if (prior?.actor.id === actor.id && prior.note === note) {
    response.json({ data: toDetails(latest) });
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
