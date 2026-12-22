import { createHash, randomBytes } from "node:crypto";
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
import { currentDeliveryPolicy } from "./delivery.routes.js";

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
  limit: 30,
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
  const findExisting = () =>
    OrderRequest.findOne({ idempotencyKey })
      .select(
        "reference status submittedAt currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa +requestHash",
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
      },
    });
  }

  try {
    // Wait for the unique index before accepting concurrent submissions on a fresh database.
    await OrderRequest.init();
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
    const policy = await currentDeliveryPolicy();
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
      response
        .status(409)
        .json({
          error: {
            code: "DELIVERY_PRICE_CHANGED",
            message: "Delivery charges changed. Review the updated total before submitting.",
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
    const products = await Product.find({
      _id: { $in: ordered.map(({ productId }) => productId) },
      status: "active",
    })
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
    const order = await OrderRequest.create({
      reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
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
    });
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
      },
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      const existing = await findExisting().catch(() => null);
      if (existing) {
        sendExisting(existing);
        return;
      }
    }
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
      "reference status submittedAt currency subtotalPaisa deliveryFeePaisa deliveryPolicyRevision taxInclusive totalPaisa items.name items.pricePaisa items.quantity -_id",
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
