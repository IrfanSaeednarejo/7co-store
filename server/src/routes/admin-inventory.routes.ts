import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose, { type PipelineStage } from "mongoose";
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
const inventoryStages: PipelineStage[] = [
  { $set: { validBalance: { $and: [
    { $ne: ["$inventory.reconciledAt", null] },
    { $isNumber: "$inventory.physicalStock" }, { $isNumber: "$inventory.reservedStock" },
    { $cond: [{ $isNumber: "$inventory.physicalStock" }, { $eq: [{ $trunc: "$inventory.physicalStock" }, "$inventory.physicalStock"] }, false] },
    { $cond: [{ $isNumber: "$inventory.reservedStock" }, { $eq: [{ $trunc: "$inventory.reservedStock" }, "$inventory.reservedStock"] }, false] },
    { $gte: ["$inventory.physicalStock", 0] }, { $gte: ["$inventory.reservedStock", 0] },
    { $lte: ["$inventory.reservedStock", "$inventory.physicalStock"] },
    { $lte: ["$inventory.physicalStock", Number.MAX_SAFE_INTEGER] },
  ] } } },
  { $set: { computedPhysical: { $cond: ["$validBalance", "$inventory.physicalStock", 0] },
    computedReserved: { $cond: ["$validBalance", "$inventory.reservedStock", 0] } } },
  { $set: { computedAvailable: { $subtract: ["$computedPhysical", "$computedReserved"] } } },
  { $set: { inventoryState: { $switch: { branches: [
    { case: { $not: ["$validBalance"] }, then: "awaiting-reconciliation" },
    { case: { $eq: ["$computedAvailable", 0] }, then: "out-of-stock" },
    { case: { $lte: ["$computedAvailable", threshold] }, then: "low-stock" },
  ], default: "in-stock" } } } },
];

adminInventoryRouter.get("/inventory/summary", async (_request, response) => {
  const [row] = await Product.aggregate<{
    totalSkus: number; physicalUnits: number; reservedUnits: number; availableUnits: number;
    lowStockProducts: number; outOfStockProducts: number; awaitingReconciliation: number;
  }>([...inventoryStages, { $group: { _id: null, totalSkus: { $sum: 1 },
    physicalUnits: { $sum: "$computedPhysical" }, reservedUnits: { $sum: "$computedReserved" }, availableUnits: { $sum: "$computedAvailable" },
    lowStockProducts: { $sum: { $cond: [{ $eq: ["$inventoryState", "low-stock"] }, 1, 0] } },
    outOfStockProducts: { $sum: { $cond: [{ $eq: ["$inventoryState", "out-of-stock"] }, 1, 0] } },
    awaitingReconciliation: { $sum: { $cond: [{ $eq: ["$inventoryState", "awaiting-reconciliation"] }, 1, 0] } },
  } }]).option({ maxTimeMS: 10000 });
  const summary = { totalSkus: row?.totalSkus ?? 0, physicalUnits: row?.physicalUnits ?? 0,
    reservedUnits: row?.reservedUnits ?? 0, availableUnits: row?.availableUnits ?? 0,
    lowStockProducts: row?.lowStockProducts ?? 0, outOfStockProducts: row?.outOfStockProducts ?? 0,
    awaitingReconciliation: row?.awaitingReconciliation ?? 0, lowStockThreshold: threshold };
  if (
    ![summary.physicalUnits, summary.reservedUnits, summary.availableUnits].every(
      Number.isSafeInteger,
    )
  )
    throw new HttpError(503, "INVENTORY_TOTAL_OVERFLOW", "Inventory summary is unavailable.");
  response.json({ data: summary });
});

adminInventoryRouter.get("/reconciliation", async (_request, response) => {
  const [opening] = await Product.aggregate<{ rows: { _id: mongoose.Types.ObjectId; name: string; sku: string }[]; total: { count: number }[] }>([
    ...inventoryStages, { $match: { inventoryState: "awaiting-reconciliation" } },
    { $facet: { rows: [{ $sort: { name: 1, _id: 1 } }, { $limit: 100 }, { $project: { name: 1, sku: 1 } }], total: [{ $count: "count" }] } },
  ]).option({ maxTimeMS: 10000 });
  const [differences] = await Product.aggregate<{ rows: { _id: mongoose.Types.ObjectId; name: string; sku: string; reservedUnits: number; activeUnits: number; difference: number }[]; total: { count: number }[] }>([
    ...inventoryStages, { $match: { validBalance: true } },
    { $lookup: { from: InventoryReservation.collection.name, localField: "_id", foreignField: "productId", as: "allocations",
      pipeline: [{ $match: { status: "active" } }, { $group: { _id: null, units: { $sum: "$quantity" } } }] } },
    { $set: { activeUnits: { $ifNull: [{ $first: "$allocations.units" }, 0] }, reservedUnits: "$inventory.reservedStock" } },
    { $set: { difference: { $subtract: ["$reservedUnits", "$activeUnits"] } } },
    { $match: { difference: { $ne: 0 } } },
    { $facet: { rows: [{ $sort: { name: 1, _id: 1 } }, { $limit: 100 }, { $project: { name: 1, sku: 1, reservedUnits: 1, activeUnits: 1, difference: 1 } }], total: [{ $count: "count" }] } },
  ]).option({ maxTimeMS: 10000 });
  const [invalid] = await Product.aggregate<{ rows: { _id: mongoose.Types.ObjectId; name: string; sku: string }[]; total: { count: number }[] }>([
    ...inventoryStages,
    { $match: { "inventory.reconciledAt": { $ne: null }, validBalance: false } },
    { $facet: { rows: [{ $sort: { name: 1, _id: 1 } }, { $limit: 100 }, { $project: { name: 1, sku: 1 } }], total: [{ $count: "count" }] } },
  ]).option({ maxTimeMS: 10000 });
  const [orphans] = await InventoryReservation.aggregate<{ rows: { _id: mongoose.Types.ObjectId; productId: mongoose.Types.ObjectId; orderId: mongoose.Types.ObjectId; quantity: number }[]; total: { count: number }[] }>([
    { $match: { status: "active" } },
    { $lookup: { from: Product.collection.name, localField: "productId", foreignField: "_id", as: "product", pipeline: [{ $project: { _id: 1 } }] } },
    { $lookup: { from: OrderRequest.collection.name, localField: "orderId", foreignField: "_id", as: "order", pipeline: [{ $project: { _id: 1 } }] } },
    { $match: { $or: [{ product: { $size: 0 } }, { order: { $size: 0 } }] } },
    { $facet: { rows: [{ $sort: { _id: 1 } }, { $limit: 100 }, { $project: { productId: 1, orderId: 1, quantity: 1 } }], total: [{ $count: "count" }] } },
  ]).option({ maxTimeMS: 10000 });
  const [duplicates] = await InventoryReservation.aggregate<{ rows: { _id: { productId: mongoose.Types.ObjectId; orderId: mongoose.Types.ObjectId }; count: number }[]; total: { count: number }[] }>([
    { $group: { _id: { productId: "$productId", orderId: "$orderId" }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $facet: { rows: [{ $sort: { count: -1, "_id.productId": 1, "_id.orderId": 1 } }, { $limit: 100 }], total: [{ $count: "count" }] } },
  ]).option({ maxTimeMS: 10000 });
  const legacyMatch = { reservationManaged: { $ne: true }, status: { $in: ["new", "reviewed", "confirmed"] as const } };
  const [legacyCount, legacy] = await Promise.all([
    OrderRequest.countDocuments(legacyMatch).maxTimeMS(5000),
    OrderRequest.find(legacyMatch).select("reference status submittedAt").sort({ submittedAt: 1, _id: 1 }).limit(100).lean().maxTimeMS(5000),
  ]);
  response.json({ data: {
    awaitingOpening: { count: opening?.total[0]?.count ?? 0, products: (opening?.rows ?? []).map((row) => ({ id: row._id.toString(), name: row.name, sku: row.sku })) },
    discrepancies: { count: differences?.total[0]?.count ?? 0, products: (differences?.rows ?? []).map((row) => ({ id: row._id.toString(), name: row.name, sku: row.sku, reservedUnits: row.reservedUnits, activeUnits: row.activeUnits, difference: row.difference })) },
    invalidBalances: { count: invalid?.total[0]?.count ?? 0, products: (invalid?.rows ?? []).map((row) => ({ id: row._id.toString(), name: row.name, sku: row.sku })) },
    orphanedAllocations: { count: orphans?.total[0]?.count ?? 0, allocations: (orphans?.rows ?? []).map((row) => ({ id: row._id.toString(), productId: row.productId.toString(), orderId: row.orderId.toString(), quantity: row.quantity })) },
    duplicateAllocations: { count: duplicates?.total[0]?.count ?? 0, groups: (duplicates?.rows ?? []).map((row) => ({ productId: row._id.productId.toString(), orderId: row._id.orderId.toString(), count: row.count })) },
    legacyCommitments: { count: legacyCount, orders: legacy.map((row) => ({ id: row._id.toString(), reference: row.reference, status: row.status, submittedAt: row.submittedAt.toISOString() })) },
  } });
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
    ...(category ? { categoryIds: new mongoose.Types.ObjectId(category) } : {}),
  };
  const sorts = {
    name: { name: 1, _id: 1 }, sku: { sku: 1, _id: 1 },
    "available-asc": { computedAvailable: 1, _id: 1 },
    "available-desc": { computedAvailable: -1, _id: 1 },
    adjusted: { "inventory.lastAdjustmentAt": -1, _id: 1 },
  } as const;
  const [result] = await Product.aggregate<{ data: ProductRecord[]; meta: { totalItems: number }[] }>([
    { $match: match }, ...inventoryStages,
    ...(requestedStatus ? [{ $match: { inventoryState: requestedStatus } } as PipelineStage] : []),
    { $facet: { data: [{ $sort: sorts[sort] }, { $skip: (page - 1) * pageSize }, { $limit: pageSize },
      { $project: { name: 1, sku: 1, slug: 1, categoryIds: 1, images: 1, status: 1, inventory: 1 } }],
      meta: [{ $count: "totalItems" }] } },
  ]).option({ maxTimeMS: 10000 });
  const totalItems = result?.meta[0]?.totalItems ?? 0;
  const totalPages = Math.ceil(totalItems / pageSize);
  const effectivePage = Math.min(page, Math.max(1, totalPages));
  const products = effectivePage === page ? result?.data ?? [] : await Product.aggregate<ProductRecord>([
    { $match: match }, ...inventoryStages,
    ...(requestedStatus ? [{ $match: { inventoryState: requestedStatus } } as PipelineStage] : []),
    { $sort: sorts[sort] }, { $skip: (effectivePage - 1) * pageSize }, { $limit: pageSize },
    { $project: { name: 1, sku: 1, slug: 1, categoryIds: 1, images: 1, status: 1, inventory: 1 } },
  ]).option({ maxTimeMS: 10000 });
  const categories = await Category.find({
    _id: { $in: products.flatMap((product) => product.categoryIds.slice(0, 1)) },
  })
    .select("name")
    .lean()
    .maxTimeMS(5000);
  const categoryNames = new Map(categories.map((item) => [item._id.toHexString(), item.name]));
  const records = await Promise.all(products.map((product) => present(product, categoryNames)));
  response.json({
    data: records,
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
