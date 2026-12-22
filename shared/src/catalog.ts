import { z } from "zod";

export const CatalogSortSchema = z.enum(["featured", "newest", "price-asc", "price-desc"]);
export const slugSchema = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const integer = (min: number, max: number) =>
  z
    .string()
    .regex(/^\d{1,16}$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const CatalogQuerySchema = z
  .strictObject({
    q: z.string().trim().max(100).optional(),
    category: slugSchema.optional(),
    brand: slugSchema.optional(),
    minPricePaisa: integer(0, Number.MAX_SAFE_INTEGER).optional(),
    maxPricePaisa: integer(0, Number.MAX_SAFE_INTEGER).optional(),
    sort: CatalogSortSchema.default("featured"),
    page: integer(1, Number.MAX_SAFE_INTEGER).default(1),
    pageSize: integer(1, 48).default(12),
  })
  .refine(
    ({ minPricePaisa, maxPricePaisa }) =>
      minPricePaisa === undefined || maxPricePaisa === undefined || minPricePaisa <= maxPricePaisa,
    { path: ["maxPricePaisa"], message: "Maximum price must be at least the minimum price." },
  );

export const CatalogImageSchema = z.object({
  secureUrl: z.url().refine((value) => {
    const url = new URL(value);
    return url.origin === "https://res.cloudinary.com" && !url.username && !url.password;
  }),
  alt: z.string().trim().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const CatalogOptionSchema = z.object({ name: z.string(), slug: slugSchema });
export const CatalogOptionsResponseSchema = z.object({ data: z.array(CatalogOptionSchema) });
export const CatalogCardSchema = z.object({
  name: z.string(),
  slug: slugSchema,
  pricePaisa: money,
  currency: z.literal("PKR"),
  image: CatalogImageSchema.nullable(),
  available: z.boolean(),
});
export const CartVerificationRequestSchema = z.strictObject({
  products: z.array(z.strictObject({ id: z.string().regex(/^[a-f\d]{24}$/), slug: slugSchema })).min(1).max(20)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Duplicate products are not allowed."),
});
export const CartVerificationResponseSchema = z.object({
  data: z.array(z.object({
    id: z.string().regex(/^[a-f\d]{24}$/),
    slug: slugSchema,
    state: z.enum(["ready", "missing"]),
    name: z.string().optional(),
    pricePaisa: money.optional(),
    available: z.boolean().optional(),
    quantityLimit: z.number().int().nonnegative().optional(),
    image: CatalogImageSchema.nullable().optional(),
  })),
});
export const CatalogResponseSchema = z.object({
  data: z.array(CatalogCardSchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
    totalItems: z.number().int().nonnegative(),
  }),
});

export const ProductDetailResponseSchema = z.object({
  data: CatalogCardSchema.omit({ image: true }).extend({
    id: z.string().regex(/^[a-f\d]{24}$/),
    shortDescription: z.string().nullable(),
    description: z.string().nullable(),
    images: z.array(CatalogImageSchema),
    brand: CatalogOptionSchema.nullable(),
    categories: z.array(CatalogOptionSchema),
    specifications: z.array(
      z.object({ name: z.string().trim().min(1), value: z.string().trim().min(1) }),
    ),
    quantityLimit: z.number().int().nonnegative().nullable(),
  }),
  related: z.array(CatalogCardSchema),
});

export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;
export type CatalogOption = z.infer<typeof CatalogOptionSchema>;
export type CatalogResponse = z.infer<typeof CatalogResponseSchema>;
export type CatalogImage = z.infer<typeof CatalogImageSchema>;
export type ProductDetailResponse = z.infer<typeof ProductDetailResponseSchema>;
