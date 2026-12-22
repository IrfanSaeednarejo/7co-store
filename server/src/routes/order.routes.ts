import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import {
  CatalogImageSchema,
  CreateOrderRequestSchema,
  LegacyCreateOrderRequestSchema,
  OrderReferenceSchema,
} from "@sevenco/shared";
import { HttpError, type FieldErrors } from "../errors/http-error.js";
import { Product } from "../models/catalog.js";
import { OrderRequest } from "../models/order-request.js";
import { InventoryReservation } from "../models/inventory-reservation.js";
import { InventoryMovement } from "../models/inventory-movement.js";
import { Shipment } from "../models/shipment.js";
import { DeliveryPolicy } from "../models/delivery-policy.js";
import { currentDeliveryPolicy } from "./delivery.routes.js";
import { env } from "../config/env.js";

export const orderRouter = Router();
const noMatch = () => new HttpError(404, "ORDER_NOT_FOUND", "Order request not found.");
const checkDatabase = () => {
  if (mongoose.connection.readyState !== 1) {
    throw new HttpError(
      503,
      "ORDER_SERVICE_UNAVAILABLE",
      "Order requests are temporarily unavailable.",
    );
  }
};

orderRouter.use("/orders", (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  response.set("Referrer-Policy", "no-referrer");
  next();
});

const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) =>
    next(new HttpError(429, "ORDER_RATE_LIMITED", "Too many submissions. Try again later.")),
});

orderRouter.post("/orders", submissionLimit, async (request, response) => {
  const parsed = CreateOrderRequestSchema.safeParse(request.body);
  const legacy = parsed.success ? null : LegacyCreateOrderRequestSchema.safeParse(request.body);
  if (!parsed.success && !legacy?.success) {
    const fields: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      (fields[issue.path.join(".") || "_form"] ??= []).push(issue.message);
    }
    throw new HttpError(422, "INVALID_ORDER", "Check your order details.", fields);
  }
  checkDatabase();
  const submission = parsed.success ? parsed.data : legacy?.success ? legacy.data : null;
  if (!submission) throw new HttpError(422, "INVALID_ORDER", "Check your order details.");
  const { idempotencyKey, ...payload } = submission;
  const ordered = [...payload.items].sort((a, b) => a.productId.localeCompare(b.productId));
  const requestHash = createHash("sha256")
    .update(JSON.stringify({ ...payload, items: ordered }))
    .digest("hex");
  const findExisting = (session?: mongoose.ClientSession) =>
    OrderRequest.findOne({ idempotencyKey })
      .session(session ?? null)
      .select(
        "reference status submittedAt currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa items.name items.pricePaisa items.quantity +requestHash",
      )
      .lean()
      .maxTimeMS(5000);
  function sendExisting(order: NonNullable<Awaited<ReturnType<typeof findExisting>>>) {
    if (order.requestHash !== requestHash) {
      throw new HttpError(
        409,
        "ORDER_ATTEMPT_CONFLICT",
        "This submission was already used for different order details.",
      );
    }
    response.status(200).json({
      data: {
        reference: order.reference,
        status: order.status,
        submittedAt: order.submittedAt,
        currency: order.currency,
        subtotalPaisa: order.subtotalPaisa ?? order.totalPaisa,
        deliveryFeePaisa: order.deliveryFeePaisa ?? null,
        totalPaisa: order.totalPaisa,
        deliveryPolicyRevision: order.deliveryPolicyRevision ?? null,
        taxInclusive: order.taxInclusive ?? null,
        items: order.items.map(({ name, pricePaisa, quantity }) => ({
          name,
          pricePaisa,
          quantity,
        })),
      },
    });
  }

  const orderId = new mongoose.Types.ObjectId();
  const reference = `SV-${randomBytes(16).toString("hex").toUpperCase()}`;
  const lineOperations = new Map(
    ordered.map(({ productId }) => [
      productId,
      { reservationId: new mongoose.Types.ObjectId(), mutationId: randomUUID() },
    ]),
  );
  try {
    // Wait for the unique index before accepting concurrent submissions on a fresh database.
    await Promise.all([OrderRequest.init(), InventoryReservation.init(), InventoryMovement.init()]);
    const existing = await findExisting();
    if (existing) {
      sendExisting(existing);
      return;
    }
    if (!parsed.success) {
      throw new HttpError(
        409,
        "PRICING_ACK_REQUIRED",
        "Review current delivery pricing before submitting.",
      );
    }
    const outcome = await mongoose.connection.transaction(async (session) => {
      const accepted = await findExisting(session);
      if (accepted) return { existing: accepted, order: null };
      const policy = await currentDeliveryPolicy(session);
      if (payload.delivery.country.trim().toLowerCase() !== "pakistan") {
        throw new HttpError(
          422,
          "UNSUPPORTED_DELIVERY_COUNTRY",
          "Delivery is available within Pakistan only.",
          { "delivery.country": ["Choose Pakistan as the delivery country."] },
        );
      }
      if (
        parsed.data.expectedDeliveryFeePaisa !== policy.deliveryFeePaisa ||
        parsed.data.expectedDeliveryPolicyRevision !== policy.revision
      ) {
        throw new HttpError(
          409,
          "DELIVERY_PRICE_CHANGED",
          "Delivery charges changed. Review the updated total before submitting.",
        );
      }
      const products = await Product.find({
        _id: { $in: ordered.map(({ productId }) => productId) },
        status: "active",
      })
        .session(session)
        .select("name sku pricePaisa currency inventory images")
        .lean()
        .maxTimeMS(5000);
      const byId = new Map(products.map((product) => [product._id.toHexString(), product]));
      const snapshots = payload.items.map(({ productId, expectedPricePaisa, quantity }) => {
        const product = byId.get(productId);
        if (
          !product ||
          product.currency !== "PKR" ||
          !product.inventory?.reconciledAt ||
          !Number.isSafeInteger(product.inventory.physicalStock) ||
          !Number.isSafeInteger(product.inventory.reservedStock) ||
          !Number.isSafeInteger(product.inventory.revision) ||
          (product.inventory.physicalStock ?? -1) < 0 ||
          (product.inventory.reservedStock ?? -1) < 0 ||
          (product.inventory.reservedStock ?? 0) > (product.inventory.physicalStock ?? 0) ||
          (product.inventory.physicalStock ?? 0) - (product.inventory.reservedStock ?? 0) < quantity
        ) {
          throw new HttpError(
            409,
            "ITEM_UNAVAILABLE",
            "One or more watches are no longer available in the selected quantity.",
          );
        }
        if (product.pricePaisa !== expectedPricePaisa) {
          throw new HttpError(
            409,
            "PRICE_CHANGED",
            "A price changed. Review your cart before submitting.",
          );
        }
        const sorted = [...(product.images ?? [])].sort(
          (a, b) => (a.position ?? 0) - (b.position ?? 0),
        );
        const image = sorted
          .map((entry) => CatalogImageSchema.safeParse(entry))
          .find((entry) => entry.success);
        return {
          productId,
          quantity,
          name: product.name,
          sku: product.sku,
          pricePaisa: product.pricePaisa,
          imageUrl: image?.data.secureUrl,
        };
      });
      const subtotal = snapshots.reduce(
        (total, item) => total + BigInt(item.pricePaisa) * BigInt(item.quantity),
        BigInt(0),
      );
      if (subtotal > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new HttpError(
          422,
          "ORDER_TOTAL_LIMIT",
          "The order is too large. Reduce the quantities and try again.",
        );
      }
      const total = subtotal + BigInt(policy.deliveryFeePaisa);
      if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new HttpError(
          422,
          "ORDER_TOTAL_LIMIT",
          "The order is too large. Reduce the quantities and try again.",
        );
      }
      const fenced = await DeliveryPolicy.updateOne(
        { _id: "default", revision: policy.revision, deliveryFeePaisa: policy.deliveryFeePaisa },
        { $set: { checkoutFence: idempotencyKey } },
        { session },
      );
      if (fenced.matchedCount !== 1)
        throw new HttpError(
          409,
          "DELIVERY_PRICE_CHANGED",
          "Delivery charges changed. Review the updated total before submitting.",
        );
      const now = new Date();
      for (const item of snapshots) {
        const product = byId.get(item.productId)!;
        const current = product.inventory!;
        const physical = current.physicalStock!;
        const reserved = current.reservedStock!;
        const revision = current.revision!;
        const nextReserved = reserved + item.quantity;
        const nextRevision = revision + 1;
        if (!Number.isSafeInteger(nextReserved) || !Number.isSafeInteger(nextRevision))
          throw new HttpError(422, "ORDER_TOTAL_LIMIT", "The requested quantity is too large.");
        const active = await InventoryReservation.aggregate<{ quantity: number }>([
          { $match: { productId: product._id, status: "active" } },
          { $group: { _id: null, quantity: { $sum: "$quantity" } } },
        ]).session(session);
        if ((active[0]?.quantity ?? 0) !== reserved)
          throw new HttpError(
            409,
            "INVENTORY_RECONCILIATION_REQUIRED",
            "Stock allocations need staff review before this watch can be ordered.",
          );
        const changed = await Product.findOneAndUpdate(
          {
            _id: product._id,
            status: "active",
            pricePaisa: item.pricePaisa,
            currency: "PKR",
            "inventory.reconciledAt": { $exists: true },
            "inventory.revision": revision,
            "inventory.reservedStock": reserved,
            $expr: {
              $gte: [
                { $subtract: ["$inventory.physicalStock", "$inventory.reservedStock"] },
                item.quantity,
              ],
            },
          },
          {
            $inc: { "inventory.reservedStock": item.quantity, "inventory.revision": 1, __v: 1 },
            $set: { "inventory.lastAdjustmentAt": now },
          },
          { session, runValidators: true, returnDocument: "after" },
        ).lean();
        if (!changed)
          throw new HttpError(
            409,
            "ITEM_UNAVAILABLE",
            "One or more watches are no longer available in the selected quantity.",
          );
        const operation = lineOperations.get(item.productId)!;
        await InventoryReservation.create(
          [
            {
              _id: operation.reservationId,
              orderId,
              productId: product._id,
              sku: item.sku,
              quantity: item.quantity,
              status: "active",
              createdAt: now,
              createdMutationId: operation.mutationId,
            },
          ],
          { session },
        );
        await InventoryMovement.create(
          [
            {
              productId: product._id,
              sku: item.sku,
              mutationId: operation.mutationId,
              requestHash: createHash("sha256")
                .update(`${idempotencyKey}:${item.productId}:reservation`)
                .digest("hex"),
              type: "reservation",
              previousPhysical: physical,
              physicalStock: physical,
              previousReserved: reserved,
              reservedStock: nextReserved,
              delta: item.quantity,
              reason: "Accepted order request",
              actor: {
                id: new mongoose.Types.ObjectId("000000000000000000000000"),
                displayName: "Checkout",
                source: "system",
              },
              at: now,
              revision: nextRevision,
              relatedReference: reference,
              relatedReservationId: operation.reservationId,
            },
          ],
          { session },
        );
      }
      const [order] = await OrderRequest.create(
        [
          {
            _id: orderId,
            reference,
            idempotencyKey,
            requestHash,
            customer: payload.customer,
            delivery: { ...payload.delivery, country: "Pakistan" },
            customerNote: payload.customerNote,
            items: snapshots,
            subtotalPaisa: Number(subtotal),
            deliveryFeePaisa: policy.deliveryFeePaisa,
            deliveryPolicyRevision: policy.revision,
            taxInclusive: policy.taxInclusive,
            totalPaisa: Number(total),
            currency: "PKR",
            reservationManaged: true,
          },
        ],
        { session },
      );
      return { existing: null, order: order! };
    });
    if (outcome.existing) {
      sendExisting(outcome.existing);
      return;
    }
    const order = outcome.order!;
    response.status(201).json({
      data: {
        reference: order.reference,
        status: order.status,
        submittedAt: order.submittedAt,
        currency: order.currency,
        subtotalPaisa: order.subtotalPaisa,
        deliveryFeePaisa: order.deliveryFeePaisa,
        totalPaisa: order.totalPaisa,
        deliveryPolicyRevision: order.deliveryPolicyRevision,
        taxInclusive: order.taxInclusive,
        items: order.items.map(({ name, pricePaisa, quantity }) => ({
          name,
          pricePaisa,
          quantity,
        })),
      },
    });
  } catch (error) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const existing = await findExisting().catch(() => null);
      if (existing) {
        sendExisting(existing);
        return;
      }
      const uncertain =
        (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) ||
        (typeof error === "object" &&
          error !== null &&
          "hasErrorLabel" in error &&
          typeof error.hasErrorLabel === "function" &&
          error.hasErrorLabel("UnknownTransactionCommitResult"));
      if (attempt < 2 && uncertain) await new Promise((resolve) => setTimeout(resolve, 100));
      else break;
    }
    if (error instanceof HttpError && error.code === "DELIVERY_PRICE_CHANGED") {
      const policy = await currentDeliveryPolicy();
      response.status(409).json({
        error: {
          code: error.code,
          message: error.message,
          requestId: request.id,
          currentPricing: {
            currency: policy.currency,
            deliveryFeePaisa: policy.deliveryFeePaisa,
            supportedCountry: policy.supportedCountry,
            taxInclusive: policy.taxInclusive,
            revision: policy.revision,
          },
        },
      });
      return;
    }
    if (error instanceof HttpError) throw error;
    // Return a bounded error without serializing potentially sensitive database details.
    throw new HttpError(
      503,
      "ORDER_SERVICE_UNAVAILABLE",
      "Couldn’t save the order request. Try again.",
    );
  }
});

orderRouter.get("/orders/confirmation/:reference", async (request, response) => {
  const parsed = OrderReferenceSchema.safeParse(request.params.reference);
  if (!parsed.success) throw noMatch();
  checkDatabase();
  const order = await OrderRequest.findOne({ reference: parsed.data })
    .select(
      "reference status submittedAt reservationManaged currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa items.name items.pricePaisa items.quantity -_id",
    )
    .lean()
    .maxTimeMS(5000)
    .catch(() => {
      throw new HttpError(
        503,
        "ORDER_SERVICE_UNAVAILABLE",
        "The receipt is temporarily unavailable.",
      );
    });
  if (!order) throw noMatch();
  const { reference, status, submittedAt, currency, totalPaisa, items } = order;
  response.json({
    data: {
      reference,
      reservationManaged: order.reservationManaged === true,
      status,
      submittedAt,
      currency,
      totalPaisa,
      subtotalPaisa: order.subtotalPaisa ?? totalPaisa,
      deliveryFeePaisa: order.deliveryFeePaisa ?? null,
      deliveryPolicyRevision: order.deliveryPolicyRevision ?? null,
      taxInclusive: order.taxInclusive ?? null,
      items: items.map(({ name, pricePaisa, quantity }) => ({ name, pricePaisa, quantity })),
    },
  });
});

const trackingLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 1000 : 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) => next(new HttpError(429, "TRACKING_RATE_LIMITED", "Too many tracking requests. Try again later.")),
});
orderRouter.get("/orders/tracking/:reference", trackingLimit, async (request, response) => {
  response.set("Cache-Control", "private, no-store");
  response.set("Referrer-Policy", "no-referrer");
  response.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  const parsed = OrderReferenceSchema.safeParse(request.params.reference);
  if (!parsed.success) throw noMatch();
  checkDatabase();
  const order = await OrderRequest.findOne({ reference: parsed.data })
    .select("reference status submittedAt reservationManaged currency subtotalPaisa deliveryFeePaisa totalPaisa items.name items.pricePaisa items.quantity")
    .lean().maxTimeMS(5000);
  if (!order) throw noMatch();
  const shipment = order.reservationManaged ? await Shipment.findOne({ orderId: order._id })
    .select("status method courierName trackingNumber preparedAt dispatchedAt deliveredAt failedAt returnedAt events.to events.at returns.lines.received returns.lines.sellable returns.lines.unsellable -_id")
    .lean().maxTimeMS(5000) : null;
  response.json({ data: {
    reference: order.reference, requestStatus: order.status, submittedAt: order.submittedAt,
    currency: order.currency, subtotalPaisa: order.subtotalPaisa ?? order.totalPaisa,
    deliveryFeePaisa: order.deliveryFeePaisa ?? null, totalPaisa: order.totalPaisa,
    items: order.items.map(({ name, pricePaisa, quantity }) => ({ name, pricePaisa, quantity })),
    shipment: shipment ? {
      status: shipment.status === "cancelled" ? "cancelled" : shipment.status,
      method: shipment.method,
      courierName: shipment.method === "courier" && shipment.dispatchedAt ? shipment.courierName : null,
      trackingNumber: shipment.method === "courier" && shipment.dispatchedAt ? shipment.trackingNumber : null,
      preparedAt: shipment.preparedAt, dispatchedAt: shipment.dispatchedAt ?? null,
      deliveredAt: shipment.deliveredAt ?? null, failedAt: shipment.failedAt ?? null,
      returnedAt: shipment.returnedAt ?? null,
      returnedUnits: shipment.returns.reduce((sum, receipt) => sum + receipt.lines.reduce((lineSum, line) => lineSum + line.received, 0), 0),
      events: shipment.events.map((event) => ({ status: event.to, at: event.at })),
    } : null,
  } });
});
