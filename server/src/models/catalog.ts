import { model, Schema } from "mongoose";

const taxonomySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    status: {
      type: String,
      enum: ["draft", "active", "archived"],
      required: true,
      default: "draft",
    },
    sortOrder: { type: Number, default: 0 },
    referenceRevision: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);
taxonomySchema.index({ status: 1, sortOrder: 1, name: 1 });
export const Category = model("Category", taxonomySchema.clone());
export const Brand = model("Brand", taxonomySchema);

const imageSchema = new Schema(
  {
    publicId: { type: String, required: true },
    secureUrl: { type: String, required: true },
    alt: { type: String, required: true },
    position: { type: Number, default: 0 },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    sku: { type: String, required: true, unique: true },
    shortDescription: String,
    description: String,
    pricePaisa: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    currency: { type: String, enum: ["PKR"], default: "PKR", required: true },
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    categoryIds: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    featuredRank: { type: Number, min: 0 },
    specifications: [new Schema({ name: String, value: String }, { _id: false })],
    images: [imageSchema],
    inventory: {
      // quantity is a read-only legacy opening-balance candidate; never use it for availability.
      quantity: { type: Number, min: 0 },
      trackQuantity: Boolean,
      physicalStock: { type: Number, min: 0, validate: Number.isSafeInteger },
      reservedStock: { type: Number, min: 0, validate: Number.isSafeInteger },
      revision: { type: Number, min: 0, validate: Number.isSafeInteger },
      reconciledAt: Date,
      lastAdjustmentAt: Date,
    },
    status: {
      type: String,
      enum: ["draft", "active", "archived"],
      required: true,
      default: "draft",
    },
  },
  { timestamps: true },
);

productSchema.index({ name: "text", sku: "text", shortDescription: "text", description: "text", "specifications.value": "text" },
  { weights: { sku: 10, name: 8, "specifications.value": 2, shortDescription: 1, description: 1 } });
productSchema.index({ status: 1, name: 1, _id: 1 });
productSchema.index({ status: 1, pricePaisa: 1, _id: 1 });
productSchema.index({ status: 1, createdAt: -1, _id: 1 });
productSchema.index({ status: 1, brandId: 1 });
productSchema.index({ status: 1, categoryIds: 1 });
productSchema.index({ "inventory.reconciledAt": 1, status: 1 });
productSchema.index({ "inventory.physicalStock": 1, "inventory.reservedStock": 1 });
export const Product = model("Product", productSchema);
