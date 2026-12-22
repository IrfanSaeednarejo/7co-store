import { Router } from "express";
import mongoose from "mongoose";
import { CartVerificationRequestSchema, CatalogImageSchema, CatalogQuerySchema, slugSchema } from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { Brand, Category, Product } from "../models/catalog.js";

export const catalogRouter = Router();

function requireDatabase() {
  if (mongoose.connection.readyState !== 1) {
    throw new HttpError(503, "CATALOG_UNAVAILABLE", "The catalog is temporarily unavailable.");
  }
}

const sorts = {
  newest: { createdAt: -1, _id: 1 },
  "price-asc": { pricePaisa: 1, _id: 1 },
  "price-desc": { pricePaisa: -1, _id: 1 },
} as const;

type PublicProductFields = {
  name: string;
  slug: string;
  pricePaisa: number;
  currency: "PKR";
  images?: { position?: number }[];
  inventory?: {
    physicalStock?: number | null;
    reservedStock?: number | null;
    reconciledAt?: Date | null;
  } | null;
};

function publicImages(images: PublicProductFields["images"]) {
  return [...(images ?? [])]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .flatMap((entry) => {
      const parsed = CatalogImageSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
}

function quantityLimit(inventory: PublicProductFields["inventory"]) {
  if (!inventory?.reconciledAt) return 0;
  const physical = inventory.physicalStock;
  const reserved = inventory.reservedStock;
  if (
    !Number.isSafeInteger(physical) ||
    !Number.isSafeInteger(reserved) ||
    physical! < 0 ||
    reserved! < 0 ||
    reserved! > physical!
  )
    return 0;
  return physical! - reserved!;
}

function catalogCard({ name, slug, pricePaisa, currency, images, inventory }: PublicProductFields) {
  return {
    name,
    slug,
    pricePaisa,
    currency,
    image: publicImages(images)[0] ?? null,
    available: quantityLimit(inventory) !== 0,
  };
}

catalogRouter.get("/products", async (request, response) => {
  const parsed = CatalogQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      (fieldErrors[String(issue.path[0] ?? "_form")] ??= []).push(issue.message);
    }
    throw new HttpError(400, "INVALID_CATALOG_QUERY", "Check your catalog filters.", fieldErrors);
  }
  requireDatabase();
  const { q, category, brand, minPricePaisa, maxPricePaisa, sort, page, pageSize } = parsed.data;
  const [brandRecord, categoryRecord] = await Promise.all([
    brand ? Brand.findOne({ slug: brand, status: "active" }).select("_id").lean() : null,
    category ? Category.findOne({ slug: category, status: "active" }).select("_id").lean() : null,
  ]);
  if ((brand && !brandRecord) || (category && !categoryRecord)) {
    response.json({ data: [], meta: { page: 1, pageSize, totalPages: 0, totalItems: 0 } });
    return;
  }

  const term = q?.replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
  if (q && !term) {
    response.json({ data: [], meta: { page: 1, pageSize, totalPages: 0, totalItems: 0 } });
    return;
  }
  const escaped = term?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const exactSku = term ? await Product.findOne({ sku: term, status: "active" }).select("_id").lean().maxTimeMS(5000) : null;
  const [matchingBrands, matchingCategories] = term ? await Promise.all([
    Brand.find({ status: "active", name: { $regex: `^${escaped}`, $options: "i" } }).select("_id").limit(20).lean().maxTimeMS(5000),
    Category.find({ status: "active", name: { $regex: `^${escaped}`, $options: "i" } }).select("_id").limit(20).lean().maxTimeMS(5000),
  ]) : [[], []];

  const match = {
    status: "active" as const,
    ...(exactSku ? { _id: exactSku._id } : term ? { $or: [
      { sku: term }, { name: term }, { $text: { $search: term } },
      ...(matchingBrands.length ? [{ brandId: { $in: matchingBrands.map((item) => item._id) } }] : []),
      ...(matchingCategories.length ? [{ categoryIds: { $in: matchingCategories.map((item) => item._id) } }] : []),
    ] } : {}),
    ...(brandRecord ? { brandId: brandRecord._id } : {}),
    ...(categoryRecord ? { categoryIds: categoryRecord._id } : {}),
    ...(minPricePaisa !== undefined || maxPricePaisa !== undefined
      ? {
          pricePaisa: {
            ...(minPricePaisa !== undefined ? { $gte: minPricePaisa } : {}),
            ...(maxPricePaisa !== undefined ? { $lte: maxPricePaisa } : {}),
          },
        }
      : {}),
  };

  const totalItems = await Product.countDocuments(match).maxTimeMS(5000);
  const totalPages = Math.ceil(totalItems / pageSize);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const offset = (currentPage - 1) * pageSize;
  const products = totalItems
    ? await Product.aggregate<PublicProductFields>([
        { $match: match },
        ...(sort === "featured"
          ? ([
              { $set: { catalogRank: { $ifNull: ["$featuredRank", Number.MAX_SAFE_INTEGER] },
                ...(term ? { exactRank: { $cond: [{ $eq: ["$sku", term] }, 0, { $cond: [{ $eq: ["$name", term] }, 1, 2] }] } } : {}) } },
              { $sort: term ? { exactRank: 1 as const, catalogRank: 1 as const, createdAt: -1 as const, _id: 1 as const } : { catalogRank: 1 as const, createdAt: -1 as const, _id: 1 as const } },
            ] as const)
          : [{ $sort: sorts[sort] }]),
        { $skip: offset },
        { $limit: pageSize },
        { $project: { name: 1, slug: 1, pricePaisa: 1, currency: 1, images: 1, inventory: 1 } },
      ]).option({ maxTimeMS: 5000 })
    : [];

  response.json({
    data: products.map(catalogCard),
    meta: { page: currentPage, pageSize, totalPages, totalItems },
  });
});

catalogRouter.post("/products/verify", async (request, response) => {
  const parsed = CartVerificationRequestSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, "INVALID_CART_VERIFICATION", "Check the selected watches.");
  requireDatabase();
  response.set("Cache-Control", "no-store");
  const products = await Product.find({
    _id: { $in: parsed.data.products.map(({ id }) => id) },
    status: "active",
  }).select("name slug pricePaisa images inventory").lean().maxTimeMS(5000);
  const byId = new Map(products.map((product) => [product._id.toHexString(), product]));
  response.json({ data: parsed.data.products.map(({ id, slug }) => {
    const product = byId.get(id);
    if (!product || product.slug !== slug) return { id, slug, state: "missing" };
    const limit = quantityLimit(product.inventory);
    return { id, slug, state: "ready", name: product.name, pricePaisa: product.pricePaisa,
      available: limit > 0, quantityLimit: limit, image: publicImages(product.images)[0] ?? null };
  }) });
});

catalogRouter.get("/products/:slug", async (request, response) => {
  const slug = slugSchema.safeParse(request.params.slug);
  const missing = new HttpError(404, "PRODUCT_NOT_FOUND", "This watch is unavailable.");
  if (!slug.success) throw missing;
  requireDatabase();

  const product = await Product.findOne({ slug: slug.data, status: "active" })
    .lean()
    .maxTimeMS(5000);
  if (!product) throw missing;

  const [brand, categories] = await Promise.all([
    Brand.findOne({ _id: product.brandId, status: "active" })
      .select("name slug -_id")
      .lean()
      .maxTimeMS(5000),
    Category.find({ _id: { $in: product.categoryIds }, status: "active" })
      .select("name slug")
      .sort({ sortOrder: 1, name: 1, slug: 1 })
      .lean()
      .maxTimeMS(5000),
  ]);
  const related = categories.length
    ? await Product.find({
        status: "active",
        _id: { $ne: product._id },
        categoryIds: { $in: categories.map(({ _id }) => _id) },
      })
        .select("name slug pricePaisa currency images inventory")
        .sort({ createdAt: -1, _id: 1 })
        .limit(3)
        .lean()
        .maxTimeMS(5000)
    : [];
  const limit = quantityLimit(product.inventory);

  response.json({
    data: {
      id: product._id.toHexString(),
      name: product.name,
      slug: product.slug,
      pricePaisa: product.pricePaisa,
      currency: product.currency,
      shortDescription: product.shortDescription?.trim() || null,
      description: product.description?.trim() || null,
      images: publicImages(product.images),
      specifications: (product.specifications ?? []).flatMap(({ name, value }) =>
        name?.trim() && value?.trim() ? [{ name: name.trim(), value: value.trim() }] : [],
      ),
      brand,
      categories: categories.map(({ name, slug }) => ({ name, slug })),
      available: limit !== 0,
      quantityLimit: limit,
    },
    related: related.map(catalogCard),
  });
});

for (const [path, collection] of [
  ["/categories", Category],
  ["/brands", Brand],
] as const) {
  catalogRouter.get(path, async (_request, response) => {
    requireDatabase();
    const data = await collection
      .find({ status: "active" })
      .select("name slug -_id")
      .sort({ sortOrder: 1, name: 1, slug: 1 })
      .lean()
      .maxTimeMS(5000);
    response.json({ data });
  });
}
