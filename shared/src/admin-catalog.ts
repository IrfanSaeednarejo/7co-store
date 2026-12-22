import { z } from "zod";
import { CatalogImageSchema, slugSchema } from "./catalog.js";
import { objectIdSchema } from "./orders.js";

export const CatalogStatusSchema = z.enum(["draft", "active", "archived"]);
export const catalogStatusLabels = {
  draft: "Draft",
  active: "Active",
  archived: "Archived",
} as const;
export const adminImageLimit = 8;
export const adminImageBytes = 8 * 1024 * 1024;
export const adminImageFormats = ["jpg", "png", "webp"] as const;
export const adminImageTypes = ["image/jpeg", "image/png", "image/webp"] as const;

const administrativeText = (max: number) => z.string().trim().min(1).max(max);
const integer = (max: number) => z.number().int().nonnegative().max(max);
const revision = integer(Number.MAX_SAFE_INTEGER);
const urlInteger = (max: number) =>
  z
    .string()
    .regex(/^\d{1,7}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max));
const listing = {
  q: z.string().trim().max(80).optional(),
  status: CatalogStatusSchema.optional(),
  page: urlInteger(1000000).default(1),
  pageSize: urlInteger(50).default(20),
};
export const AdminProductQuerySchema = z.strictObject({
  ...listing,
  brand: objectIdSchema.optional(),
  category: objectIdSchema.optional(),
  sort: z.enum(["updated", "name", "price-asc", "price-desc"]).default("updated"),
});
export const AdminTaxonomyQuerySchema = z.strictObject(listing);
export type AdminProductQuery = z.infer<typeof AdminProductQuerySchema>;
export type AdminTaxonomyQuery = z.infer<typeof AdminTaxonomyQuerySchema>;
export const AdminRevisionSchema = z.strictObject({ revision });

export const TaxonomyInputSchema = z.strictObject({
  name: administrativeText(120),
  slug: slugSchema,
  description: z.string().trim().max(2000),
  status: CatalogStatusSchema,
  sortOrder: integer(1000000),
});
export const TaxonomyUpdateSchema = TaxonomyInputSchema.partial().extend({ revision });

const imageInput = z.strictObject({
  publicId: z.string().trim().min(1).max(255),
  alt: z.string().trim().max(160),
});
const specification = z.strictObject({
  name: administrativeText(80),
  value: administrativeText(300),
});
const productFields = {
  name: administrativeText(140),
  slug: slugSchema,
  sku: administrativeText(80),
  shortDescription: z.string().trim().max(300),
  description: z.string().trim().max(8000),
  pricePaisa: integer(Number.MAX_SAFE_INTEGER),
  brandId: objectIdSchema,
  categoryIds: z.array(objectIdSchema).max(30),
  featuredRank: integer(1000000).nullable(),
  specifications: z.array(specification).max(30),
  images: z.array(imageInput).max(adminImageLimit),
  status: CatalogStatusSchema,
};

function validateProduct(
  input: z.output<z.ZodObject<typeof productFields>>,
  context: z.RefinementCtx,
) {
  const fail = (path: string, message: string) =>
    context.addIssue({ code: "custom", path: [path], message });
  if (new Set(input.categoryIds).size !== input.categoryIds.length)
    fail("categoryIds", "Choose each category once.");
  if (new Set(input.images.map(({ publicId }) => publicId)).size !== input.images.length)
    fail("images", "Use each image once.");
  if (input.status !== "active") return;
  if (!input.shortDescription)
    fail("shortDescription", "Add a short description before publishing.");
  if (!input.categoryIds.length) fail("categoryIds", "Choose a category before publishing.");
  if (!input.images.length || input.images.some(({ alt }) => !alt))
    fail("images", "Add at least one verified image and describe each image before publishing.");
}
export const ProductInputSchema = z.strictObject(productFields).superRefine(validateProduct);
export const ProductUpdateSchema = z.strictObject(productFields).partial().extend({ revision });
export type ProductInput = z.infer<typeof ProductInputSchema>;
export type TaxonomyInput = z.infer<typeof TaxonomyInputSchema>;

export const AdminMediaSchema = CatalogImageSchema.omit({ alt: true }).extend({
  publicId: z.string(),
});
const asset = AdminMediaSchema.extend({ alt: z.string() });
const base = z.object({ id: objectIdSchema, revision, updatedAt: z.iso.datetime() });
export const AdminTaxonomyOptionSchema = z.object({
  id: objectIdSchema,
  name: z.string(),
  slug: slugSchema,
  status: CatalogStatusSchema,
});
export const AdminCatalogOptionsSchema = z.object({
  data: z.object({
    brands: z.array(AdminTaxonomyOptionSchema),
    categories: z.array(AdminTaxonomyOptionSchema),
  }),
});
const taxonomy = TaxonomyInputSchema.safeExtend(base.shape).extend({
  referencedProducts: z.number().int().nonnegative(),
});
const meta = z.object({
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  totalItems: z.number().int().nonnegative(),
});
const product = z
  .object(productFields)
  .extend({
    ...base.shape,
    images: z.array(asset),
    currency: z.literal("PKR"),
    inventory: z.object({
      trackQuantity: z.boolean(),
      quantity: integer(Number.MAX_SAFE_INTEGER),
      reconciled: z.boolean(),
      physicalStock: integer(Number.MAX_SAFE_INTEGER),
      reservedStock: integer(Number.MAX_SAFE_INTEGER),
      availableStock: integer(Number.MAX_SAFE_INTEGER),
    }),
  });
const productSummary = product
  .pick({
    id: true,
    revision: true,
    name: true,
    slug: true,
    sku: true,
    status: true,
    pricePaisa: true,
    currency: true,
    brandId: true,
    updatedAt: true,
  })
  .extend({ image: asset.nullable() });
export const AdminProductResponseSchema = z.object({ data: product });
export const AdminProductsResponseSchema = z.object({ data: z.array(productSummary), meta });
export const AdminTaxonomiesResponseSchema = z.object({ data: z.array(taxonomy), meta });
export type AdminProduct = z.infer<typeof product>;
export type AdminTaxonomy = z.infer<typeof taxonomy>;
export type AdminMedia = z.infer<typeof AdminMediaSchema>;

const uploadId = z.string().regex(/^sevenco\/catalog\/[a-f0-9-]{36}$/);
export const UploadRequestSchema = z.strictObject({
  filename: administrativeText(255),
  contentType: z.enum(adminImageTypes),
  bytes: z.number().int().positive().max(adminImageBytes),
});
export const UploadVerificationSchema = z.strictObject({
  publicId: uploadId,
  expiresAt: z.number().int().positive(),
  proof: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export const UploadSignatureResponseSchema = z.object({
  data: UploadVerificationSchema.extend({
    cloudName: z.string().regex(/^[A-Za-z0-9_-]+$/),
    apiKey: z.string(),
    signature: z.string().regex(/^[a-f0-9]{64}$/),
    timestamp: z.number().int().positive(),
    allowedFormats: z.literal("jpg,png,webp"),
  }),
});
export const UploadAssetResponseSchema = z.object({ data: AdminMediaSchema });
