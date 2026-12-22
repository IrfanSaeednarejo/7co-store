import { model, Schema } from "mongoose";

const safe = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const actor = new Schema(
  {
    id: { type: Schema.Types.ObjectId, required: true },
    displayName: { type: String, required: true },
    source: { type: String, enum: ["staff", "system"], default: "staff" },
  },
  { _id: false },
);
const movement = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, required: true, ref: "Product", index: true },
    sku: { type: String, required: true },
    mutationId: { type: String, required: true, unique: true },
    requestHash: { type: String, required: true, select: false },
    type: {
      type: String,
      required: true,
      enum: [
        "opening-balance",
        "restock",
        "manual-correction",
        "damaged-removal",
        "other",
        "reservation",
        "release",
        "dispatch",
        "return",
      ],
    },
    previousPhysical: safe,
    physicalStock: safe,
    previousReserved: safe,
    reservedStock: safe,
    delta: { type: Number, required: true, validate: Number.isSafeInteger },
    reason: { type: String, required: true },
    actor: { type: actor, required: true },
    at: { type: Date, required: true },
    revision: safe,
    relatedReference: String,
    relatedReservationId: { type: Schema.Types.ObjectId, ref: "InventoryReservation", required: function(this: { type: string }) { return this.type === "dispatch" || this.type === "return"; } },
    relatedReturnReceiptId: { type: Schema.Types.ObjectId, required: function(this: { type: string }) { return this.type === "return"; } },
  },
  { versionKey: false },
);
movement.index({ productId: 1, at: -1, _id: -1 });
movement.index(
  { productId: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: "opening-balance" } },
);
movement.pre("save", function () {
  if (!this.isNew) throw new Error("Inventory movements are append-only.");
});
for (const operation of [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
] as const) {
  movement.pre(operation, function () {
    throw new Error("Inventory movements are append-only.");
  });
}
export const InventoryMovement = model("InventoryMovement", movement);
