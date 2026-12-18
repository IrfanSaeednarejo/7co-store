import { model, Schema } from "mongoose";

const schema = new Schema(
  {
    publicId: { type: String, required: true, unique: true, immutable: true },
    secureUrl: { type: String, required: true, immutable: true },
    format: { type: String, required: true, immutable: true },
    width: { type: Number, required: true, immutable: true },
    height: { type: Number, required: true, immutable: true },
    bytes: { type: Number, required: true, immutable: true },
  },
  { timestamps: true },
);
export const CatalogAsset = model("CatalogAsset", schema);
