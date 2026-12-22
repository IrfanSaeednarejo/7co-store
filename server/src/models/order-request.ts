import { model, Schema } from "mongoose";
import { OrderStatusSchema } from "@sevenco/shared";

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
const actor = new Schema({ id: text, displayName: text }, { _id: false });
const eventFields = {
  id: text,
  actor: { type: actor, required: true },
  at: { type: Date, required: true },
} as const;
const staffNote = new Schema({ ...eventFields, note: text }, { _id: false });
const statusEvent = new Schema(
  {
    ...eventFields,
    from: { ...text, enum: OrderStatusSchema.options },
    to: { ...text, enum: OrderStatusSchema.options },
    note: String,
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
    status: { ...text, enum: OrderStatusSchema.options, default: "new" },
    reservationManaged: { type: Boolean, immutable: true },
    staffNotes: { type: [staffNote], select: false, default: [] },
    statusHistory: { type: [statusEvent], select: false, default: [] },
    currency: { ...text, enum: ["PKR"], immutable: true },
    items: { type: [item], required: true, immutable: true },
    subtotalPaisa: { ...money, immutable: true },
    deliveryFeePaisa: { type: Number, min: 0, validate: Number.isSafeInteger, immutable: true },
    deliveryPolicyRevision: {
      type: Number,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },
    taxInclusive: { type: Boolean, immutable: true },
    totalPaisa: { ...money, immutable: true },
  },
  { timestamps: { createdAt: "submittedAt", updatedAt: "updatedAt" } } as const,
);
orderSchema.index({ status: 1, submittedAt: -1 });
orderSchema.index({ status: 1, reservationManaged: 1, submittedAt: 1, _id: 1 });
orderSchema.index({ "statusHistory.to": 1, "statusHistory.at": 1 });
orderSchema.index({ submittedAt: -1, _id: -1 });

export const OrderRequest = model("OrderRequest", orderSchema);
