import { model, Schema } from "mongoose";

const reservationSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, required: true, ref: "OrderRequest", immutable: true },
    productId: { type: Schema.Types.ObjectId, required: true, ref: "Product", immutable: true },
    sku: { type: String, required: true, immutable: true },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },
    status: { type: String, required: true, enum: ["active", "released", "consumed"], default: "active" },
    createdAt: { type: Date, required: true, immutable: true },
    createdMutationId: { type: String, required: true, immutable: true },
    releasedAt: Date,
    releaseMutationId: String,
    releaseReason: String,
    consumedAt: Date,
    consumeMutationId: String,
  },
  { versionKey: false },
);
reservationSchema.index({ orderId: 1, productId: 1 }, { unique: true });
reservationSchema.index({ productId: 1, status: 1, createdAt: 1 });
reservationSchema.index({ orderId: 1, status: 1 });
reservationSchema.index({ createdMutationId: 1 }, { unique: true });
reservationSchema.index({ releaseMutationId: 1 }, { unique: true, sparse: true });
reservationSchema.index({ consumeMutationId: 1 }, { unique: true, sparse: true });
reservationSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], function () {
  throw new Error("Reservations cannot be deleted.");
});
export const InventoryReservation = model("InventoryReservation", reservationSchema);
