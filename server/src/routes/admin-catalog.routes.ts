import { Router } from "express";
import mongoose, { type ClientSession } from "mongoose";
import {
  AdminProductQuerySchema,
  AdminRevisionSchema,
  AdminTaxonomyQuerySchema,
  CatalogImageSchema,
  ProductInputSchema,
  ProductUpdateSchema,
  TaxonomyInputSchema,
  TaxonomyUpdateSchema,
  type ProductInput,
  type TaxonomyInput,
} from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { Brand, Category, Product } from "../models/catalog.js";
import { CatalogAsset } from "../models/catalog-asset.js";
import {
  catalogErrors,
  catalogId,
  escapeSearch,
  missingCatalogRecord,
  pageMeta,
  revisionMatch,
  staleCatalogRecord,
  validateCatalog,
} from "./admin-catalog-helpers.js";

export const adminCatalogRouter = Router();
const findProduct = (id: string, session?: ClientSession) =>
  Product.findById(id)
    .session(session ?? null)
    .lean()
    .maxTimeMS(5000);
type ProductRecord = NonNullable<Awaited<ReturnType<typeof findProduct>>>;
type TaxonomyRecord = NonNullable<Awaited<ReturnType<typeof findTaxonomy>>>;
function findTaxonomy(model: typeof Brand, id: string, session?: ClientSession) {
  return model
    .findById(id)
    .session(session ?? null)
    .lean()
    .maxTimeMS(5000);
}

function productDetail(record: ProductRecord) {
  return {
    id: record._id.toHexString(),
    revision: record.__v ?? 0,
    updatedAt: record.updatedAt,
    name: record.name,
    slug: record.slug,
    sku: record.sku,
    shortDescription: record.shortDescription ?? "",
    description: record.description ?? "",
    pricePaisa: record.pricePaisa,
    currency: record.currency,
    brandId: record.brandId.toHexString(),
    categoryIds: record.categoryIds.map((id) => id.toHexString()),
    featuredRank: record.featuredRank ?? null,
    status: record.status,
    specifications: record.specifications.flatMap(({ name, value }) =>
      name?.trim() && value?.trim() ? [{ name: name.trim(), value: value.trim() }] : [],
    ),
    images: [...record.images]
      .sort((a, b) => a.position - b.position)
      .flatMap(({ publicId, secureUrl, width, height, alt }) => {
        const verified = CatalogImageSchema.omit({ alt: true }).safeParse({
          secureUrl,
          width,
          height,
        });
        return verified.success ? [{ publicId, ...verified.data, alt: alt ?? "" }] : [];
      }),
    inventory: {
      trackQuantity: record.inventory?.trackQuantity === true,
      quantity: record.inventory?.quantity ?? 0,
      reconciled: !!record.inventory?.reconciledAt,
      physicalStock: record.inventory?.physicalStock ?? 0,
      reservedStock: record.inventory?.reservedStock ?? 0,
      availableStock: record.inventory?.reconciledAt
        ? (record.inventory.physicalStock ?? 0) - (record.inventory.reservedStock ?? 0)
        : 0,
    },
  };
}
function taxonomyDetail(record: TaxonomyRecord, referencedProducts: number) {
  return {
    id: record._id.toHexString(),
    revision: record.__v ?? 0,
    updatedAt: record.updatedAt,
    name: record.name,
    slug: record.slug,
    status: record.status,
    description: record.description ?? "",
    sortOrder: record.sortOrder ?? 0,
    referencedProducts,
  };
}
const option = (record: TaxonomyRecord) => ({
  id: record._id.toHexString(),
  name: record.name,
  slug: record.slug,
  status: record.status,
});

adminCatalogRouter.get("/catalog/options", async (_request, response) => {
  const [brands, categories] = await Promise.all([
    Brand.find().sort({ sortOrder: 1, name: 1, _id: 1 }).lean().maxTimeMS(5000),
    Category.find().sort({ sortOrder: 1, name: 1, _id: 1 }).lean().maxTimeMS(5000),
  ]);
  response.json({ data: { brands: brands.map(option), categories: categories.map(option) } });
});

const sorts = {
  updated: { updatedAt: -1, _id: 1 },
  name: { name: 1, _id: 1 },
  "price-asc": { pricePaisa: 1, _id: 1 },
  "price-desc": { pricePaisa: -1, _id: 1 },
} as const;
adminCatalogRouter.get("/products", async (request, response) => {
  const { q, status, brand, category, sort, page, pageSize } = validateCatalog(
    AdminProductQuerySchema,
    request.query,
    400,
  );
  const contains = q ? new RegExp(escapeSearch(q), "i") : undefined;
  const filter = {
    ...(contains ? { $or: [{ name: contains }, { sku: contains }] } : {}),
    ...(status ? { status } : {}),
    ...(brand ? { brandId: brand } : {}),
    ...(category ? { categoryIds: category } : {}),
  };
  const meta = pageMeta(await Product.countDocuments(filter).maxTimeMS(5000), page, pageSize);
  const products = await Product.find(filter)
    .sort(sorts[sort])
    .skip((meta.page - 1) * pageSize)
    .limit(pageSize)
    .lean()
    .maxTimeMS(5000);
  response.json({
    meta,
    data: products.map((record) => {
      const {
        id,
        revision,
        name,
        slug,
        sku,
        status,
        pricePaisa,
        currency,
        brandId,
        updatedAt,
        images,
      } = productDetail(record);
      return {
        id,
        revision,
        name,
        slug,
        sku,
        status,
        pricePaisa,
        currency,
        brandId,
        updatedAt,
        image: images[0] ?? null,
      };
    }),
  });
});
adminCatalogRouter.get("/products/:id", async (request, response) => {
  const record = await findProduct(catalogId(request.params.id));
  if (!record) throw missingCatalogRecord();
  response.json({ data: productDetail(record) });
});

async function productWrite(input: ProductInput, session: ClientSession, previous?: ProductRecord) {
  const taxonomyState =
    input.status === "active" ? ("active" as const) : { $ne: "archived" as const };
  const brand = await Brand.updateOne(
    { _id: input.brandId, status: taxonomyState },
    { $inc: { referenceRevision: 1 } },
    { session, timestamps: false },
  );
  if (!brand.matchedCount)
    throw new HttpError(422, "INVALID_BRAND_REFERENCE", "Choose a usable brand.", {
      brandId: ["Active products require an active brand."],
    });
  if (input.categoryIds.length) {
    const categories = await Category.updateMany(
      { _id: { $in: input.categoryIds }, status: taxonomyState },
      { $inc: { referenceRevision: 1 } },
      { session, timestamps: false },
    );
    if (categories.matchedCount !== input.categoryIds.length)
      throw new HttpError(422, "INVALID_CATEGORY_REFERENCE", "Choose usable categories.", {
        categoryIds: ["Active products require active categories."],
      });
  }

  const assets = await CatalogAsset.find({
    publicId: { $in: input.images.map(({ publicId }) => publicId) },
  })
    .session(session)
    .lean()
    .maxTimeMS(5000);
  const byId = new Map(assets.map((asset) => [asset.publicId, asset]));
  const existing = new Map(
    (previous ? productDetail(previous).images : []).map((image) => [image.publicId, image]),
  );
  const images = input.images.map(({ publicId, alt }, position) => {
    const source = byId.get(publicId) ?? existing.get(publicId);
    if (!source)
      throw new HttpError(
        422,
        "CATALOG_IMAGE_UNVERIFIED",
        "Upload and verify the image before attaching it.",
        {
          images: [
            "Only verified uploads or images already attached to this product can be saved.",
          ],
        },
      );
    return {
      publicId,
      alt,
      position,
      width: source.width,
      height: source.height,
      secureUrl: source.secureUrl,
    };
  });
  const { featuredRank, ...rest } = input;
  return { ...rest, images, ...(featuredRank !== null ? { featuredRank } : {}) };
}

adminCatalogRouter.post("/products", async (request, response) => {
  const input = validateCatalog(ProductInputSchema, request.body);
  const record = await mongoose.connection.transaction(async (session) => {
    const data = await productWrite(input, session);
    return new Product({ ...data, currency: "PKR" }).save({ session });
  });
  response.status(201).json({ data: productDetail(record.toObject()) });
});
adminCatalogRouter.patch("/products/:id", async (request, response) => {
  const id = catalogId(request.params.id);
  const { revision, ...changes } = validateCatalog(ProductUpdateSchema, request.body);
  const record = await mongoose.connection.transaction(async (session) => {
    const current = await findProduct(id, session);
    if (!current) throw missingCatalogRecord();
    if ((current.__v ?? 0) !== revision) throw staleCatalogRecord();
    const {
      name,
      sku,
      slug,
      description,
      shortDescription,
      brandId,
      categoryIds,
      featuredRank,
      specifications,
      images,
      pricePaisa,
      status,
    } = productDetail(current);
    const merged = validateCatalog(ProductInputSchema, {
      name,
      sku,
      slug,
      description,
      shortDescription,
      brandId,
      categoryIds,
      featuredRank,
      specifications,
      images: images.map(({ publicId, alt }) => ({ publicId, alt })),
      pricePaisa,
      status,
      ...changes,
    });
    const data = await productWrite(merged, session, current);
    if (current.inventory?.reconciledAt && data.sku !== current.sku)
      throw new HttpError(
        409,
        "INVENTORY_SKU_LOCKED",
        "SKU cannot change after opening stock is confirmed.",
      );
    return Product.findOneAndUpdate(
      { _id: id, __v: revisionMatch(revision) },
      {
        $set: data,
        $inc: { __v: 1 },
        ...(merged.featuredRank === null ? { $unset: { featuredRank: 1 } } : {}),
      },
      { session, returnDocument: "after", runValidators: true },
    )
      .lean()
      .maxTimeMS(5000);
  });
  if (!record) throw staleCatalogRecord();
  response.json({ data: productDetail(record) });
});

adminCatalogRouter.delete("/products/:id", async (request, response) => {
  const id = catalogId(request.params.id);
  const { revision } = validateCatalog(AdminRevisionSchema, request.body);
  const product = await findProduct(id);
  if (product && (product.inventory?.reservedStock ?? 0) > 0)
    throw new HttpError(
      409,
      "INVENTORY_ALLOCATED",
      "Release allocated stock before archiving this product.",
    );
  const changed = await Product.updateOne(
    { _id: id, __v: revisionMatch(revision) },
    { $set: { status: "archived" }, $inc: { __v: 1 } },
  ).maxTimeMS(5000);
  if (!changed.matchedCount) {
    if (!(await Product.exists({ _id: id }))) throw missingCatalogRecord();
    throw staleCatalogRecord();
  }
  response.status(204).end();
});

for (const { path, model, field } of [
  { path: "brands", model: Brand, field: "brandId" },
  { path: "categories", model: Category, field: "categoryIds" },
] as const) {
  async function refs(ids: mongoose.Types.ObjectId[]) {
    return Product.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { [field]: { $in: ids }, status: { $ne: "archived" } } },
      ...(field === "categoryIds"
        ? [{ $unwind: "$categoryIds" }, { $match: { categoryIds: { $in: ids } } }]
        : []),
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    ]).option({ maxTimeMS: 5000 });
  }

  async function revise(id: string, revision: number, changes: Partial<TaxonomyInput>) {
    return mongoose.connection.transaction(async (session) => {
      // Acquire the same taxonomy write lock used by product publishing before checking references.
      const previous = await model
        .findOneAndUpdate(
          { _id: id, __v: revisionMatch(revision) },
          { $set: changes, $inc: { __v: 1 } },
          { session, returnDocument: "before", runValidators: true },
        )
        .lean()
        .maxTimeMS(5000);
      if (!previous) {
        if (!(await findTaxonomy(model, id, session))) throw missingCatalogRecord();
        throw staleCatalogRecord();
      }
      if (changes.status && changes.status !== previous.status && changes.status !== "active") {
        const referenceStatus =
          changes.status === "archived" ? { $ne: "archived" as const } : ("active" as const);
        const referenced = await Product.exists({ [field]: id, status: referenceStatus })
          .session(session)
          .maxTimeMS(5000);
        if (referenced)
          throw new HttpError(
            409,
            "CATALOG_REFERENCE_IN_USE",
            "Reassign or archive the referencing products first.",
          );
      }
      const updated = await findTaxonomy(model, id, session);
      if (!updated) throw missingCatalogRecord();
      const referenced = await Product.countDocuments({ [field]: id, status: { $ne: "archived" } })
        .session(session)
        .maxTimeMS(5000);
      return taxonomyDetail(updated, referenced);
    });
  }

  adminCatalogRouter.get(`/${path}`, async (request, response) => {
    const { q, status, page, pageSize } = validateCatalog(
      AdminTaxonomyQuerySchema,
      request.query,
      400,
    );
    const filter = {
      ...(q
        ? {
            $or: [
              { name: new RegExp(escapeSearch(q), "i") },
              { slug: new RegExp(escapeSearch(q), "i") },
            ],
          }
        : {}),
      ...(status ? { status } : {}),
    };
    const meta = pageMeta(await model.countDocuments(filter).maxTimeMS(5000), page, pageSize);
    const docs = await model
      .find(filter)
      .sort({ sortOrder: 1, name: 1, _id: 1 })
      .skip((meta.page - 1) * pageSize)
      .limit(pageSize)
      .lean()
      .maxTimeMS(5000);
    const counts = new Map(
      (await refs(docs.map(({ _id }) => _id))).map(({ _id, count }) => [_id.toHexString(), count]),
    );
    response.json({
      meta,
      data: docs.map((doc) => taxonomyDetail(doc, counts.get(doc._id.toHexString()) ?? 0)),
    });
  });
  adminCatalogRouter.post(`/${path}`, async (request, response) => {
    const data = validateCatalog(TaxonomyInputSchema, request.body);
    const record = await model.create(data);
    response.status(201).json({ data: taxonomyDetail(record.toObject(), 0) });
  });
  adminCatalogRouter.patch(`/${path}/:id`, async (request, response) => {
    const { revision, ...changes } = validateCatalog(TaxonomyUpdateSchema, request.body);
    response.json({ data: await revise(catalogId(request.params.id), revision, changes) });
  });
  adminCatalogRouter.delete(`/${path}/:id`, async (request, response) => {
    const { revision } = validateCatalog(AdminRevisionSchema, request.body);
    await revise(catalogId(request.params.id), revision, { status: "archived" });
    response.status(204).end();
  });
}
adminCatalogRouter.use(catalogErrors);
