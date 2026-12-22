import { model, Schema } from "mongoose";

const actor = new Schema({ id: { type: Schema.Types.ObjectId, required: true }, displayName: { type: String, required: true } }, { _id: false });
const event = new Schema({
  mutationId: { type: String, required: true },
  requestHash: { type: String, required: true },
  from: String,
  to: { type: String, required: true },
  actor: { type: actor, required: true },
  at: { type: Date, required: true },
}, { _id: false });
const returnLine = new Schema({
  productId: { type: Schema.Types.ObjectId, required: true },
  sku: { type: String, required: true },
  received: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  sellable: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  unsellable: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  inspectionOutcome: { type: String, required: true, enum: ["sellable", "unsellable", "mixed"] },
}, { _id: false });
const receipt = new Schema({
  mutationId: { type: String, required: true },
  requestHash: { type: String, required: true },
  lines: { type: [returnLine], required: true },
  reason: { type: String, required: true },
  actor: { type: actor, required: true },
  at: { type: Date, required: true },
}, { _id: true });

const shipmentSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, required: true, unique: true, immutable: true, ref: "OrderRequest" },
  status: { type: String, required: true, enum: ["preparing", "dispatched", "in-transit", "delivered", "delivery-failed", "returned", "cancelled"] },
  method: { type: String, required: true, enum: ["courier", "manual"] },
  courierName: String,
  trackingNumber: String,
  manualDetails: String,
  internalNotes: { type: String, select: false },
  preparedAt: { type: Date, required: true },
  dispatchedAt: Date,
  deliveredAt: Date,
  failedAt: Date,
  failureReason: { type: String, select: false },
  returnedAt: Date,
  revision: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  events: { type: [event], default: [] },
  returns: { type: [receipt], default: [] },
}, { timestamps: true });
shipmentSchema.index({ status: 1, updatedAt: -1 });
shipmentSchema.index({ updatedAt: -1, _id: -1 });
shipmentSchema.index({ dispatchedAt: 1 });
shipmentSchema.index({ deliveredAt: 1 });
shipmentSchema.index({ failedAt: 1 });
shipmentSchema.index({ "returns.at": 1 });
shipmentSchema.index({ trackingNumber: 1 }, { sparse: true });
export const Shipment = model("Shipment", shipmentSchema);
