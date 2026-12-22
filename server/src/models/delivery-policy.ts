import { model, Schema } from "mongoose";

const fee = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const policySchema = new Schema({
  _id: { type: String, required: true, enum: ["default"] },
  deliveryFeePaisa: fee,
  currency: { type: String, required: true, enum: ["PKR"] },
  supportedCountry: { type: String, required: true, enum: ["Pakistan"] },
  taxInclusive: { type: Boolean, required: true, validate: (value: boolean) => value === true },
  revision: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  checkoutFence: { type: String, select: false },
  updatedAt: { type: Date, required: true },
  updatedBy: { type: String, required: true },
});

const changeSchema = new Schema({
  mutationId: { type: String, required: true, unique: true, immutable: true },
  requestHash: { type: String, required: true, immutable: true, select: false },
  actorId: { type: String, required: true, immutable: true },
  actorName: { type: String, required: true, immutable: true },
  reason: { type: String, required: true, immutable: true },
  previousFeePaisa: { type: Number, min: 0, validate: Number.isSafeInteger, immutable: true },
  resultingFeePaisa: { ...fee, immutable: true },
  revision: { type: Number, required: true, min: 1, immutable: true },
  at: { type: Date, required: true, immutable: true },
  kind: { type: String, required: true, enum: ["initialize", "update"], immutable: true },
});
changeSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "deleteOne", "deleteMany"],
  function () {
    throw new Error("Delivery policy audit is append only.");
  },
);

export const DeliveryPolicy = model("DeliveryPolicy", policySchema);
export const DeliveryPolicyChange = model("DeliveryPolicyChange", changeSchema);
