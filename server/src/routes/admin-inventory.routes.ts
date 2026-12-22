import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import {
  InventoryQuerySchema,
  OpeningBalanceSchema,
  StockAdjustmentSchema,
  objectIdSchema,
  type InventoryQuery,
} from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { Product, Category } from "../models/catalog.js";
import { InventoryMovement } from "../models/inventory-movement.js";
import { InventoryReservation } from "../models/inventory-reservation.js";
import { OrderRequest } from "../models/order-request.js";
import { validateCatalog, escapeSearch } from "./admin-catalog-helpers.js";

export const adminInventoryRouter = Router();
const threshold = Number(process.env.INVENTORY_LOW_STOCK_THRESHOLD ?? 3);
if (!Number.isSafeInteger(threshold) || threshold < 0)
  throw new Error("INVENTORY_LOW_STOCK_THRESHOLD must be a nonnegative safe integer");

type ProductRecord = NonNullable<Awaited<ReturnType<typeof readProduct>>>;
const readProduct = (id: string) => Product.findById(id).lean().maxTimeMS(5000);
function id(value: unknown) {
  const parsed = objectIdSchema.safeParse(value);
  if (!parsed.success)
    throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
  return parsed.data;
}
function safe(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
function balance(product: ProductRecord) {
  const inventory = product.inventory;
  const physical = safe(inventory?.physicalStock);
  const reserved = safe(inventory?.reservedStock);
  const reconciled =
    !!inventory?.reconciledAt && physical !== null && reserved !== null && reserved <= physical;
  return {
    reconciled,
    physicalStock: reconciled ? physical! : 0,
    reservedStock: reconciled ? reserved! : 0,
    availableStock: reconciled ? physical! - reserved! : 0,
    revision: safe(inventory?.revision) ?? 0,
    legacyQuantity: safe(inventory?.quantity),
  };
}
function status(value: ReturnType<typeof balance>) {
  if (!value.reconciled) return "awaiting-reconciliation" as const;
  if (value.availableStock === 0) return "out-of-stock" as const;
  if (value.availableStock <= threshold) return "low-stock" as const;
  return "in-stock" as const;
}
async function present(product: ProductRecord, categoryNames?: Map<string, string>) {
  const b = balance(product);
  const category =
    !categoryNames && product.categoryIds[0]
      ? await Category.findById(product.categoryIds[0]).select("name").lean().maxTimeMS(5000)
      : null;
  return {
    id: product._id.toHexString(),
    name: product.name,
    sku: product.sku,
    slug: product.slug,
    category:
      categoryNames?.get(product.categoryIds[0]?.toHexString() ?? "") ?? category?.name ?? null,
    image: product.images[0]?.secureUrl ?? null,
    publicationStatus: product.status,
    ...b,
    status: status(b),
    lastAdjustmentAt: product.inventory?.lastAdjustmentAt?.toISOString() ?? null,
  };
}
function movementView(doc: NonNullable<Awaited<ReturnType<typeof readMovement>>>) {
  return {
    id: doc._id.toHexString(),
    productId: doc.productId.toHexString(),
    sku: doc.sku,
    mutationId: doc.mutationId,
    type: doc.type,
    previousPhysical: doc.previousPhysical,
    physicalStock: doc.physicalStock,
    previousReserved: doc.previousReserved,
    reservedStock: doc.reservedStock,
    delta: doc.delta,
    reason: doc.reason,
    actor: {
      id: doc.actor.id.toHexString(),
      displayName: doc.actor.displayName,
      source: doc.actor.source ?? "staff",
    },
    at: doc.at.toISOString(),
    revision: doc.revision,
    ...(doc.relatedReference ? { relatedReference: doc.relatedReference } : {}),
    ...(doc.relatedReservationId
      ? { relatedReservationId: doc.relatedReservationId.toHexString() }
      : {}),
  };
}
const readMovement = (mutationId: string) =>
  InventoryMovement.findOne({ mutationId }).select("+requestHash").lean().maxTimeMS(5000);
function query(requestQuery: unknown): InventoryQuery {
  return validateCatalog(InventoryQuerySchema, requestQuery, 400);
}
async function listProducts() {
  return Product.find().select("inventory").lean().maxTimeMS(10000);
}

adminInventoryRouter.get("/inventory/summary", async (_request, response) => {
  const products = await listProducts();
  const summary = {
    totalSkus: products.length,
    physicalUnits: 0,
    reservedUnits: 0,
    availableUnits: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
    awaitingReconciliation: 0,
    lowStockThreshold: threshold,
  };
  for (const product of products) {
    const b = balance(product);
    const state = status(b);
    if (state === "awaiting-reconciliation") summary.awaitingReconciliation++;
    else {
      summary.physicalUnits += b.physicalStock;
      summary.reservedUnits += b.reservedStock;
      summary.availableUnits += b.availableStock;
      if (state === "low-stock") summary.lowStockProducts++;
      if (state === "out-of-stock") summary.outOfStockProducts++;
    }
  }
  if (
    ![summary.physicalUnits, summary.reservedUnits, summary.availableUnits].every(
      Number.isSafeInteger,
    )
  )
    throw new HttpError(503, "INVENTORY_TOTAL_OVERFLOW", "Inventory summary is unavailable.");
  response.json({ data: summary });
});

adminInventoryRouter.get("/inventory", async (request, response) => {
  const { q, category, status: requestedStatus, sort, page, pageSize } = query(request.query);
  const match = {
    ...(q
      ? {
          $or: [
            { name: new RegExp(escapeSearch(q), "i") },
            { sku: new RegExp(escapeSearch(q), "i") },
          ],
        }
      : {}),
    ...(category ? { categoryIds: category } : {}),
  };
  const products = await Product.find(match)
    .select("name sku slug categoryIds images status inventory")
    .lean()
    .maxTimeMS(10000);
  const categories = await Category.find({
    _id: { $in: products.flatMap((product) => product.categoryIds.slice(0, 1)) },
  })
    .select("name")
    .lean()
    .maxTimeMS(5000);
  const categoryNames = new Map(categories.map((item) => [item._id.toHexString(), item.name]));
  let records = await Promise.all(products.map((product) => present(product, categoryNames)));
  if (requestedStatus) records = records.filter((record) => record.status === requestedStatus);
  records.sort((a, b) =>
    sort === "sku"
      ? a.sku.localeCompare(b.sku)
      : sort === "available-asc"
        ? a.availableStock - b.availableStock
        : sort === "available-desc"
          ? b.availableStock - a.availableStock
          : sort === "adjusted"
            ? (b.lastAdjustmentAt ?? "").localeCompare(a.lastAdjustmentAt ?? "")
            : a.name.localeCompare(b.name),
  );
  const totalItems = records.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  const effectivePage = Math.min(page, Math.max(1, totalPages));
  response.json({
    data: records.slice((effectivePage - 1) * pageSize, effectivePage * pageSize),
    meta: { page: effectivePage, pageSize, totalItems, totalPages },
  });
});

adminInventoryRouter.get("/inventory/:id", async (request, response) => {
  const product = await readProduct(id(request.params.id));
  if (!product) throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
  response.json({ data: await present(product) });
});
adminInventoryRouter.get("/inventory/:id/history", async (request, response) => {
  const productId = id(request.params.id);
  if (!(await Product.exists({ _id: productId })))
    throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
  const page = Number(request.query.page ?? 1);
  const pageSize = Number(request.query.pageSize ?? 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 50
  )
    throw new HttpError(400, "INVALID_INVENTORY_QUERY", "Check the history page.");
  const totalItems = await InventoryMovement.countDocuments({ productId });
  const totalPages = Math.ceil(totalItems / pageSize);
  const effectivePage = Math.min(page, Math.max(1, totalPages));
  const rows = await InventoryMovement.find({ productId })
    .sort({ at: -1, _id: -1 })
    .skip((effectivePage - 1) * pageSize)
    .limit(pageSize)
    .lean()
    .maxTimeMS(5000);
  response.json({
    data: rows.map(movementView),
    meta: { page: effectivePage, pageSize, totalItems, totalPages },
  });
});
adminInventoryRouter.get("/inventory/:id/reservations", async (request, response) => {
  const productId = id(request.params.id);
  const product = await readProduct(productId);
  if (!product) throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
  const active = await InventoryReservation.aggregate<{ quantity: number }>([
    { $match: { productId: product._id, status: "active" } },
    { $group: { _id: null, quantity: { $sum: "$quantity" } } },
  ]);
  const rows = await InventoryReservation.find({ productId: product._id })
    .sort({ status: 1, createdAt: -1 })
    .limit(50)
    .lean()
    .maxTimeMS(5000);
  const orders = await OrderRequest.find({ _id: { $in: rows.map((row) => row.orderId) } })
    .select("reference")
    .lean()
    .maxTimeMS(5000);
  const references = new Map(orders.map((order) => [order._id.toHexString(), order.reference]));
  response.json({
    data: rows.map((row) => ({
      id: row._id.toHexString(),
      orderId: row.orderId.toHexString(),
      reference: references.get(row.orderId.toHexString()) ?? "Unavailable order",
      quantity: row.quantity,
      createdAt: row.createdAt,
      status: row.status,
      releasedAt: row.releasedAt ?? null,
    })),
    meta: {
      activeUnits: active[0]?.quantity ?? 0,
      balanceMatchesAllocations:
        (active[0]?.quantity ?? 0) === (product.inventory?.reservedStock ?? 0),
    },
  });
});

async function mutate(
  productId: string,
  input: {
    mutationId: string;
    revision: number;
    reason: string;
    physicalStock?: number;
    delta?: number;
    type?: "restock" | "manual-correction" | "damaged-removal" | "other";
  },
  response: import("express").Response,
) {
  const type = input.physicalStock !== undefined ? "opening-balance" : input.type!;
  const requestHash = createHash("sha256")
    .update(JSON.stringify({ productId, ...input, type }))
    .digest("hex");
  const actor = response.locals.adminSession.admin;
  await InventoryMovement.init();
  const existing = await readMovement(input.mutationId);
  async function sendPrior(prior: NonNullable<typeof existing>) {
    if (prior.requestHash !== requestHash || prior.productId.toHexString() !== productId)
      throw new HttpError(
        409,
        "INVENTORY_OPERATION_CONFLICT",
        "This operation ID was used for different details.",
      );
    const product = await readProduct(productId);
    if (!product) throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
    response.json({ data: { inventory: await present(product), movement: movementView(prior) } });
  }
  if (existing) return sendPrior(existing);
  try {
    const movement = await mongoose.connection.transaction(async (session) => {
      const product = await Product.findById(productId).session(session).lean().maxTimeMS(5000);
      if (!product) throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
      const current = balance(product);
      if (current.revision !== input.revision)
        throw new HttpError(409, "INVENTORY_STALE", "Inventory changed. Refresh and try again.");
      if (type === "opening-balance" && current.reconciled)
        throw new HttpError(
          409,
          "INVENTORY_ALREADY_RECONCILED",
          "Opening stock was already confirmed.",
        );
      if (type !== "opening-balance" && !current.reconciled)
        throw new HttpError(409, "INVENTORY_NOT_RECONCILED", "Confirm opening stock first.");
      const nextPhysical =
        type === "opening-balance" ? input.physicalStock! : current.physicalStock + input.delta!;
      if (!Number.isSafeInteger(nextPhysical) || nextPhysical < current.reservedStock)
        throw new HttpError(
          422,
          "INVENTORY_INVALID_BALANCE",
          "Physical stock cannot fall below reserved stock or exceed safe limits.",
        );
      const now = new Date();
      const nextRevision = current.revision + 1;
      if (!Number.isSafeInteger(nextRevision))
        throw new HttpError(422, "INVENTORY_INVALID_BALANCE", "Inventory revision limit reached.");
      const filter = {
        _id: product._id,
        "inventory.revision": current.revision === 0 ? { $in: [null, 0] } : current.revision,
        ...(type === "opening-balance"
          ? { "inventory.reconciledAt": { $exists: false } }
          : { "inventory.reconciledAt": { $exists: true } }),
      };
      const changed = await Product.findOneAndUpdate(
        filter,
        {
          $set: {
            "inventory.physicalStock": nextPhysical,
            "inventory.reservedStock": current.reservedStock,
            "inventory.revision": nextRevision,
            "inventory.reconciledAt": product.inventory?.reconciledAt ?? now,
            "inventory.lastAdjustmentAt": now,
            "inventory.trackQuantity": true,
          },
          $inc: { __v: 1 },
        },
        { session, returnDocument: "after", runValidators: true },
      ).lean();
      if (!changed)
        throw new HttpError(409, "INVENTORY_STALE", "Inventory changed. Refresh and try again.");
      const [record] = await InventoryMovement.create(
        [
          {
            productId: product._id,
            sku: product.sku,
            mutationId: input.mutationId,
            requestHash,
            type,
            previousPhysical: current.physicalStock,
            physicalStock: nextPhysical,
            previousReserved: current.reservedStock,
            reservedStock: current.reservedStock,
            delta: nextPhysical - current.physicalStock,
            reason: input.reason,
            actor: { id: actor.id, displayName: actor.displayName },
            at: now,
            revision: nextRevision,
          },
        ],
        { session },
      );
      return record!.mutationId;
    });
    const product = await readProduct(productId);
    if (!product) throw new HttpError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
    const committed = await readMovement(movement);
    if (!committed)
      throw new HttpError(
        503,
        "INVENTORY_UNAVAILABLE",
        "Inventory movement is temporarily unavailable.",
      );
    response.json({
      data: { inventory: await present(product), movement: movementView(committed) },
    });
  } catch (error) {
    const prior = await readMovement(input.mutationId);
    if (prior) return sendPrior(prior);
    if (error instanceof HttpError) throw error;
    throw new HttpError(
      503,
      "INVENTORY_UNAVAILABLE",
      "Inventory could not be updated. Retry with the same operation ID.",
    );
  }
}
adminInventoryRouter.post("/inventory/:id/opening", async (request, response) => {
  const productId = id(request.params.id);
  const input = validateCatalog(OpeningBalanceSchema, request.body);
  await mutate(productId, input, response);
});
adminInventoryRouter.post("/inventory/:id/adjustments", async (request, response) => {
  const productId = id(request.params.id);
  const input = validateCatalog(StockAdjustmentSchema, request.body);
  await mutate(productId, input, response);
});
