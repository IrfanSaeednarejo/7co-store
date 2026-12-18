import { model, Schema } from "mongoose";

const text = { type: String, required: true };
const money = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };

const customer = new Schema({ fullName: text, email: text, phone: text }, { _id: false });
const delivery = new Schema(
  {
    addressLine1: text,
    addressLine2: String,
    city: text,
    region: String,
    postalCode: String,
    country: text,
  },
  { _id: false },
);

const item = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, required: true, ref: "Product" },
    name: text,
    sku: text,
    pricePaisa: money,
    quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    imageUrl: String,
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    reference: { ...text, unique: true, immutable: true },
    idempotencyKey: { ...text, unique: true, immutable: true, select: false },
    requestHash: { ...text, immutable: true, select: false },
    customer: { type: customer, required: true, select: false },
    delivery: { type: delivery, required: true, select: false },
    customerNote: { type: String, select: false },
    status: { ...text, default: "new" },
    currency: { ...text, enum: ["PKR"], immutable: true },
    items: { type: [item], required: true, immutable: true },
    subtotalPaisa: { ...money, immutable: true },
    totalPaisa: { ...money, immutable: true },
  },
  { timestamps: { createdAt: "submittedAt", updatedAt: "updatedAt" } } as const,
);
orderSchema.index({ status: 1, submittedAt: -1 });

export const OrderRequest = model("OrderRequest", orderSchema);
