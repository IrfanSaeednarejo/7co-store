import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import {
  CatalogImageSchema,
  CreateOrderRequestSchema,
  OrderReferenceSchema,
} from "@sevenco/shared";
import { HttpError, type FieldErrors } from "../errors/http-error.js";
import { Product } from "../models/catalog.js";
import { OrderRequest } from "../models/order-request.js";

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
  if (!parsed.success) {
    const fields: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      (fields[issue.path.join(".") || "_form"] ??= []).push(issue.message);
    }
    throw new HttpError(422, "INVALID_ORDER", "Check your order details.", fields);
  }
  checkDatabase();
  const { idempotencyKey, ...payload } = parsed.data;
  const ordered = [...payload.items].sort((a, b) => a.productId.localeCompare(b.productId));
  const requestHash = createHash("sha256")
    .update(JSON.stringify({ ...payload, items: ordered }))
    .digest("hex");
  const findExisting = () =>
    OrderRequest.findOne({ idempotencyKey })
      .select("reference status submittedAt +requestHash")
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
      data: { reference: order.reference, status: order.status, submittedAt: order.submittedAt },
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
    const order = await OrderRequest.create({
      reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
      idempotencyKey,
      requestHash,
      customer: payload.customer,
      delivery: payload.delivery,
      customerNote: payload.customerNote,
      items: snapshots,
      subtotalPaisa: Number(subtotal),
      totalPaisa: Number(subtotal),
      currency: "PKR",
    });
    response.status(201).json({
      data: { reference: order.reference, status: order.status, submittedAt: order.submittedAt },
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
      "reference status submittedAt currency totalPaisa items.name items.pricePaisa items.quantity -_id",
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
      items: items.map(({ name, pricePaisa, quantity }) => ({ name, pricePaisa, quantity })),
    },
  });
});
