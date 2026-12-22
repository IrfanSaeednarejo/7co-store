import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import type { z } from "zod";
import { objectIdSchema, ShipmentPreparationSchema, ShipmentTransitionSchema, ShipmentQueueQuerySchema, ReturnReceiptSchema, type AdminSessionView } from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { OrderRequest } from "../models/order-request.js";
import { Shipment } from "../models/shipment.js";
import { InventoryReservation } from "../models/inventory-reservation.js";
import { InventoryMovement } from "../models/inventory-movement.js";
import { Product } from "../models/catalog.js";

export const adminShipmentsRouter = Router();
const awaitingPreparationStages: mongoose.PipelineStage[] = [
  { $match: { status: "confirmed", reservationManaged: true } },
  { $lookup: { from: Shipment.collection.name, localField: "_id", foreignField: "orderId", as: "prepared", pipeline: [{ $project: { _id: 1 } }] } },
  { $match: { prepared: { $size: 0 } } },
];
async function awaitingPreparationCount() {
  const [row] = await OrderRequest.aggregate<{ count: number }>([...awaitingPreparationStages, { $count: "count" }]).option({ maxTimeMS: 5000 });
  return row?.count ?? 0;
}
const conflict = () => new HttpError(409, "SHIPMENT_CONFLICT", "Shipment changed. Reload and review it.");
const discrepancy = () => new HttpError(409, "INVENTORY_DISCREPANCY", "Inventory needs staff review before this action.");
const missing = () => new HttpError(404, "SHIPMENT_NOT_FOUND", "Shipment not found.");
const hash = (input: unknown) => createHash("sha256").update(JSON.stringify(input)).digest("hex");
const parseId = (input: unknown) => {
  const parsed = objectIdSchema.safeParse(input);
  if (!parsed.success) throw missing();
  return parsed.data;
};
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new HttpError(422, "INVALID_SHIPMENT_INPUT", "Check the shipment details.");
  return result.data;
}
const actorOf = (session: AdminSessionView) => ({
  id: session.admin.id,
  displayName: session.admin.displayName,
});
const safeShipment = (shipment: InstanceType<typeof Shipment>) => ({
  id: shipment._id.toString(), orderId: shipment.orderId.toString(), status: shipment.status,
  method: shipment.method, courierName: shipment.courierName ?? null,
  trackingNumber: shipment.trackingNumber ?? null, manualDetails: shipment.manualDetails ?? null,
  preparedAt: shipment.preparedAt, dispatchedAt: shipment.dispatchedAt ?? null,
  deliveredAt: shipment.deliveredAt ?? null, failedAt: shipment.failedAt ?? null,
  failureReason: shipment.failureReason ?? null, returnedAt: shipment.returnedAt ?? null,
  revision: shipment.revision, events: shipment.events, returns: shipment.returns,
});
const findShipment = async (id: string) => {
  const shipment = await Shipment.findById(id).select("+failureReason +internalNotes");
  if (!shipment) throw missing();
  return shipment;
};
async function activeAllocations(order: InstanceType<typeof OrderRequest>, session: mongoose.ClientSession) {
  if (order.reservationManaged !== true) throw conflict();
  const rows = await InventoryReservation.find({ orderId: order._id }).session(session);
  if (rows.length !== order.items.length || rows.some((row) => row.status !== "active")) throw discrepancy();
  for (const item of order.items) {
    const row = rows.find((allocation) => allocation.productId.equals(item.productId));
    if (!row || row.quantity !== item.quantity || row.sku !== item.sku) throw discrepancy();
  }
  return rows;
}
async function inventoryFor(row: { productId: mongoose.Types.ObjectId; quantity: number }, session: mongoose.ClientSession) {
  const product = await Product.findById(row.productId).session(session);
  const physical = product?.inventory?.physicalStock;
  const reserved = product?.inventory?.reservedStock;
  const revision = product?.inventory?.revision;
  if (!product || !Number.isSafeInteger(physical) || !Number.isSafeInteger(reserved) || !Number.isSafeInteger(revision) ||
      !Number.isSafeInteger(revision! + 1) || physical! < reserved! || reserved! < row.quantity || !product.inventory?.reconciledAt) throw discrepancy();
  const active = await InventoryReservation.aggregate<{ quantity: number }>([
    { $match: { productId: product._id, status: "active" } },
    { $group: { _id: null, quantity: { $sum: "$quantity" } } },
  ]).session(session);
  if ((active[0]?.quantity ?? 0) !== reserved) throw discrepancy();
  return { product, physical: Number(physical), reserved: Number(reserved), revision: Number(revision) };
}
const recover = async (id: string, mutationId: string, requestHash: string) => {
  const shipment = await Shipment.findById(id);
  const event = shipment?.events.find((entry) => entry.mutationId === mutationId);
  const receipt = shipment?.returns.find((entry) => entry.mutationId === mutationId);
  if (event || receipt) {
    if ((event?.requestHash ?? receipt?.requestHash) !== requestHash) throw conflict();
    return shipment;
  }
  return null;
};

adminShipmentsRouter.get("/shipments", async (request, response) => {
  const parsed = ShipmentQueueQuerySchema.safeParse(request.query);
  if (!parsed.success) throw new HttpError(400, "INVALID_SHIPMENT_QUERY", "Check shipment filters.");
  const { page, status, returns, from, to, sort } = parsed.data;
  if ((returns === "partial" && status === "returned") || (returns === "complete" && status && status !== "returned"))
    throw new HttpError(400, "INVALID_SHIPMENT_QUERY", "Return and status filters conflict.");
  const pageSize = 20;
  const q = parsed.data.q ?? "";
  if (q && !/^SV-[0-9A-F]{1,32}$/.test(q) && !/^[A-Z0-9 -]{3,100}$/.test(q)) throw new HttpError(400, "INVALID_SHIPMENT_QUERY", "Invalid search.");
  const match: Record<string, unknown> = { ...(status ? { status } : {}),
    ...(returns === "complete" ? { status: "returned" } : returns === "partial" ? { "returns.0": { $exists: true }, ...(!status ? { status: { $ne: "returned" } } : {}) } : {}),
    ...(from || to ? { updatedAt: { ...(from ? { $gte: new Date(`${from}T00:00:00+05:00`) } : {}),
      ...(to ? { $lt: new Date(new Date(`${to}T00:00:00+05:00`).getTime() + 86400000) } : {}) } } : {}) };
  if (q) {
    if (q.startsWith("SV-")) {
      const orders = await OrderRequest.find({ reference: { $regex: `^${q}` } }).select("_id").limit(100).lean();
      match.orderId = { $in: orders.map((order) => order._id) };
    } else match.trackingNumber = { $regex: `^${q}$`, $options: "i" };
  }
  const [totalItems, awaitingPreparation] = await Promise.all([
    Shipment.countDocuments(match).maxTimeMS(5000), awaitingPreparationCount(),
  ]);
  const totalPages = Math.ceil(totalItems / pageSize);
  const effectivePage = Math.min(page, Math.max(1, totalPages));
  const direction = sort === "oldest" ? 1 : -1;
  const shipments = await Shipment.find(match).sort({ updatedAt: direction, _id: direction })
    .skip((effectivePage - 1) * pageSize).limit(pageSize).maxTimeMS(5000);
  const orderIds = shipments.map((shipment) => shipment.orderId);
  const orders = await OrderRequest.find({ _id: { $in: orderIds } }).select("reference status submittedAt").lean();
  const byOrder = new Map(orders.map((order) => [order._id.toString(), order]));
  response.json({ data: shipments.map((shipment) => { const order = byOrder.get(shipment.orderId.toString()); return { ...safeShipment(shipment), order: order ? { reference: order.reference, status: order.status } : undefined }; }), meta: { page: effectivePage, pageSize, totalItems, totalPages, awaitingPreparation } });
});

adminShipmentsRouter.get("/shipments/awaiting-preparation", async (_request, response) => {
  const confirmed = await OrderRequest.aggregate<{ _id: mongoose.Types.ObjectId; reference: string; submittedAt: Date; items: { quantity: number }[] }>([
    ...awaitingPreparationStages,
    { $sort: { submittedAt: 1, _id: 1 } }, { $limit: 200 },
    { $project: { reference: 1, submittedAt: 1, "items.quantity": 1 } },
  ]).option({ maxTimeMS: 5000 });
  response.json({ data: confirmed.map((order) => ({
    orderId: order._id.toString(), reference: order.reference, submittedAt: order.submittedAt,
    units: order.items.reduce((sum, item) => sum + item.quantity, 0),
  })) });
});

adminShipmentsRouter.get("/shipments/metrics", async (_request, response) => {
  const [newOrders, prepared, dispatched, transit, exceptions, delivered, oldest] = await Promise.all([
    OrderRequest.countDocuments({ status: "new" }),
    Shipment.countDocuments({ status: "preparing" }),
    Shipment.countDocuments({ status: "dispatched" }),
    Shipment.countDocuments({ status: "in-transit" }),
    Shipment.countDocuments({ status: "delivery-failed" }),
    Shipment.countDocuments({ status: "delivered" }),
    InventoryReservation.findOne({ status: "active" }).select("createdAt").sort({ createdAt: 1 }).lean(),
  ]);
  const awaitingPreparation = await awaitingPreparationCount();
  response.json({ data: { newOrders, awaitingPreparation,
    awaitingDispatch: prepared, dispatched, inTransit: transit, exceptions, delivered,
    oldestPendingReservationMinutes: oldest ? Math.max(0, Math.floor((Date.now() - new Date(oldest.createdAt).getTime()) / 60000)) : null } });
});

adminShipmentsRouter.get("/shipments/:id", async (request, response) => {
  const shipment = await findShipment(parseId(request.params.id));
  const order = await OrderRequest.findById(shipment.orderId).select("reference status submittedAt items currency subtotalPaisa deliveryFeePaisa totalPaisa +customer +delivery");
  const reservations = await InventoryReservation.find({ orderId: shipment.orderId }).lean();
  response.json({ data: { ...safeShipment(shipment), order, reservations } });
});

adminShipmentsRouter.post("/orders/:id/shipment", async (request, response) => {
  const id = parseId(request.params.id);
  const input = parse(ShipmentPreparationSchema, request.body);
  const requestHash = hash(input);
  const actor = actorOf(response.locals.adminSession);
  const existing = await Shipment.findOne({ orderId: id });
  if (existing) {
    const prior = await recover(existing._id.toString(), input.mutationId, requestHash);
    if (prior) { response.json({ data: safeShipment(prior) }); return; }
    throw conflict();
  }
  try {
    await Shipment.init();
    await mongoose.connection.transaction(async (session) => {
      const order = await OrderRequest.findById(id).session(session);
      if (!order || order.status !== "confirmed" || !order.reservationManaged) throw conflict();
      const rows = await activeAllocations(order, session);
      for (const row of rows) await inventoryFor(row, session);
      const fenced = await OrderRequest.updateOne({ _id: order._id, status: "confirmed", reservationManaged: true }, { $inc: { __v: 1 } }, { session });
      if (fenced.modifiedCount !== 1) throw conflict();
      const at = new Date();
      await Shipment.create([{ orderId: id, status: "preparing", method: input.method,
        courierName: input.courierName, trackingNumber: input.trackingNumber,
        manualDetails: input.manualDetails, internalNotes: input.internalNotes,
        preparedAt: at, revision: 1,
        events: [{ mutationId: input.mutationId, requestHash, to: "preparing", actor, at }] }], { session });
    });
  } catch (error) {
    const latest = await Shipment.findOne({ orderId: id });
    if (latest) {
      const prior = await recover(latest._id.toString(), input.mutationId, requestHash);
      if (prior) { response.json({ data: safeShipment(prior) }); return; }
    }
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, "SHIPMENT_UNAVAILABLE", "Shipment preparation could not be confirmed. Retry with the same details.");
  }
  const shipment = await Shipment.findOne({ orderId: id });
  if (!shipment) throw conflict();
  response.status(201).json({ data: safeShipment(shipment) });
});

adminShipmentsRouter.patch("/shipments/:id/status", async (request, response) => {
  const id = parseId(request.params.id);
  const input = parse(ShipmentTransitionSchema, request.body);
  const requestHash = hash(input);
  const actor = actorOf(response.locals.adminSession);
  const prior = await recover(id, input.mutationId, requestHash);
  if (prior) { response.json({ data: safeShipment(prior) }); return; }
  const allowed: Record<string, string[]> = {
    preparing: ["dispatched"], dispatched: ["in-transit", "delivered", "delivery-failed"],
    "in-transit": ["delivered", "delivery-failed"], "delivery-failed": ["in-transit"],
  };
  if (!allowed[input.from]?.includes(input.to)) throw conflict();
  try {
    await Promise.all([InventoryReservation.init(), InventoryMovement.init(), Shipment.init()]);
    await mongoose.connection.transaction(async (session) => {
      const shipment = await Shipment.findById(id).session(session);
      if (!shipment || shipment.status !== input.from || shipment.revision !== input.expectedRevision) throw conflict();
      if (input.to === "in-transit" && input.from === "delivery-failed" && shipment.returns.length) throw conflict();
      const order = await OrderRequest.findById(shipment.orderId).session(session);
      if (!order || order.status !== "confirmed" || !order.reservationManaged) throw conflict();
      const at = new Date();
      if (input.to === "dispatched") {
        const rows = await activeAllocations(order, session);
        for (const row of rows) {
          const { product, physical, reserved, revision } = await inventoryFor(row, session);
          const changed = await Product.updateOne({ _id: product._id, "inventory.revision": revision,
            "inventory.physicalStock": physical, "inventory.reservedStock": reserved,
            $expr: { $and: [{ $gte: ["$inventory.physicalStock", row.quantity] }, { $gte: ["$inventory.reservedStock", row.quantity] }] } },
          { $inc: { "inventory.physicalStock": -row.quantity, "inventory.reservedStock": -row.quantity, "inventory.revision": 1, __v: 1 }, $set: { "inventory.lastAdjustmentAt": at } },
          { session, runValidators: true });
          if (changed.modifiedCount !== 1) throw conflict();
          const lineId = `${input.mutationId}:${row._id.toString()}`;
          const consumed = await InventoryReservation.updateOne({ _id: row._id, status: "active" }, { $set: { status: "consumed", consumedAt: at, consumeMutationId: lineId } }, { session });
          if (consumed.modifiedCount !== 1) throw conflict();
          await InventoryMovement.create([{ productId: product._id, sku: row.sku, mutationId: lineId,
            requestHash: hash({ requestHash, reservationId: row._id.toString() }), type: "dispatch",
            previousPhysical: physical, physicalStock: physical - row.quantity,
            previousReserved: reserved, reservedStock: reserved - row.quantity, delta: -row.quantity,
            reason: "Shipment dispatch", actor: { ...actor, source: "staff" }, at, revision: revision + 1,
            relatedReference: order.reference, relatedReservationId: row._id }], { session });
        }
      }
      if (input.to === "delivered") {
        const orderChanged = await OrderRequest.updateOne({ _id: order._id, status: "confirmed" },
          { $set: { status: "fulfilled" }, $push: { statusHistory: { id: input.mutationId, from: "confirmed", to: "fulfilled", actor, at } } }, { session });
        if (orderChanged.modifiedCount !== 1) throw conflict();
      }
      const fields: Record<string, unknown> = { status: input.to };
      if (input.to === "dispatched") fields.dispatchedAt = at;
      if (input.to === "delivered") fields.deliveredAt = at;
      if (input.to === "delivery-failed") { fields.failedAt = at; fields.failureReason = input.failureReason; }
      const changed = await Shipment.updateOne({ _id: id, status: input.from, revision: input.expectedRevision,
        "events.mutationId": { $ne: input.mutationId } },
        { $set: fields, $inc: { revision: 1 }, $push: { events: { mutationId: input.mutationId, requestHash,
          from: input.from, to: input.to, actor, at } } }, { session, runValidators: true });
      if (changed.modifiedCount !== 1) throw conflict();
    });
  } catch (error) {
    const recovered = await recover(id, input.mutationId, requestHash);
    if (recovered) { response.json({ data: safeShipment(recovered) }); return; }
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, "SHIPMENT_UNAVAILABLE", "Shipment update could not be confirmed. Retry with the same details.");
  }
  response.json({ data: safeShipment(await findShipment(id)) });
});

adminShipmentsRouter.post("/shipments/:id/returns", async (request, response) => {
  const id = parseId(request.params.id);
  const input = parse(ReturnReceiptSchema, request.body);
  const requestHash = hash(input);
  const actor = actorOf(response.locals.adminSession);
  const prior = await recover(id, input.mutationId, requestHash);
  if (prior) { response.json({ data: safeShipment(prior) }); return; }
  if (new Set(input.lines.map((line) => line.productId)).size !== input.lines.length ||
      input.lines.some((line) => line.received !== line.sellable + line.unsellable)) throw new HttpError(422, "INVALID_RETURN", "Inspect every received unit exactly once.");
  try {
    await mongoose.connection.transaction(async (session) => {
      const shipment = await Shipment.findById(id).session(session);
      if (!shipment || !["delivery-failed", "delivered"].includes(shipment.status) || shipment.revision !== input.expectedRevision) throw conflict();
      const order = await OrderRequest.findById(shipment.orderId).session(session);
      if (!order || !order.reservationManaged) throw conflict();
      const at = new Date();
      const receiptId = new mongoose.Types.ObjectId();
      const lines = [];
      for (const line of input.lines) {
        const item = order.items.find((row) => row.productId.toString() === line.productId);
        const consumed = await InventoryReservation.findOne({ orderId: order._id, productId: line.productId, status: "consumed" }).session(session);
        const earlier = shipment.returns.flatMap((receipt) => receipt.lines).filter((row) => row.productId.toString() === line.productId).reduce((sum, row) => sum + row.received, 0);
        if (!item || !consumed || earlier + line.received > item.quantity) throw conflict();
        lines.push({ ...line, sku: item.sku, inspectionOutcome: line.sellable === 0 ? "unsellable" : line.unsellable === 0 ? "sellable" : "mixed" });
        if (!line.sellable) continue;
        const product = await Product.findById(line.productId).session(session);
        const physical = product?.inventory?.physicalStock;
        const reserved = product?.inventory?.reservedStock;
        const revision = product?.inventory?.revision;
        if (!product || !Number.isSafeInteger(physical) || !Number.isSafeInteger(reserved) || !Number.isSafeInteger(revision) ||
            !Number.isSafeInteger(physical! + line.sellable) || !Number.isSafeInteger(revision! + 1) || physical! < reserved!) throw discrepancy();
        const active = await InventoryReservation.aggregate<{ quantity: number }>([
          { $match: { productId: product._id, status: "active" } },
          { $group: { _id: null, quantity: { $sum: "$quantity" } } },
        ]).session(session);
        if ((active[0]?.quantity ?? 0) !== reserved) throw discrepancy();
        const changed = await Product.updateOne({ _id: product._id, "inventory.revision": revision,
          "inventory.physicalStock": physical, "inventory.reservedStock": reserved },
          { $inc: { "inventory.physicalStock": line.sellable, "inventory.revision": 1, __v: 1 }, $set: { "inventory.lastAdjustmentAt": at } },
          { session, runValidators: true });
        if (changed.modifiedCount !== 1) throw conflict();
        await InventoryMovement.create([{ productId: product._id, sku: item.sku,
          mutationId: `${input.mutationId}:${line.productId}`, requestHash: hash({ requestHash, productId: line.productId }),
          type: "return", previousPhysical: Number(physical), physicalStock: Number(physical) + line.sellable,
          previousReserved: Number(reserved), reservedStock: Number(reserved), delta: line.sellable,
          reason: input.reason, actor: { ...actor, source: "staff" }, at, revision: Number(revision) + 1,
          relatedReference: order.reference, relatedReservationId: consumed._id, relatedReturnReceiptId: receiptId }], { session });
      }
      const total = order.items.reduce((sum, item) => sum + item.quantity, 0);
      const returned = shipment.returns.flatMap((receipt) => receipt.lines).reduce((sum, line) => sum + line.received, 0) + input.lines.reduce((sum, line) => sum + line.received, 0);
      const full = returned === total;
      const changed = await Shipment.updateOne({ _id: id, status: shipment.status, revision: input.expectedRevision,
        "returns.mutationId": { $ne: input.mutationId } },
        { $set: full ? { status: "returned", returnedAt: at } : {}, $inc: { revision: 1 },
          $push: { returns: { _id: receiptId, mutationId: input.mutationId, requestHash, lines, reason: input.reason, actor, at },
            events: { mutationId: input.mutationId, requestHash, from: shipment.status, to: full ? "returned" : "delivery-failed", actor, at } } },
        { session, runValidators: true });
      if (changed.modifiedCount !== 1) throw conflict();
    });
  } catch (error) {
    const recovered = await recover(id, input.mutationId, requestHash);
    if (recovered) { response.json({ data: safeShipment(recovered) }); return; }
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, "RETURN_UNAVAILABLE", "Return receipt could not be confirmed. Retry with the same details.");
  }
  response.json({ data: safeShipment(await findShipment(id)) });
});
