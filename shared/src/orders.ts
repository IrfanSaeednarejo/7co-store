import { z } from "zod";
import { PaisaSchema } from "./delivery.js";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/);
export const OrderReferenceSchema = z.string().regex(/^SV-[A-F0-9]{32}$/);
const price = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const quantity = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

const required = (label: string, length: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(length, `Use ${length} characters or fewer.`);
const optional = (length: number) => z.string().trim().max(length).optional();

export const OrderContactSchema = z.strictObject({
  fullName: required("your full name", 120),
  email: required("your email address", 254).pipe(z.email("Enter a valid email address.")),
  phone: required("your phone number", 40).refine(
    (value) =>
      /^[+\d().\s-]+$/.test(value) &&
      value.replace(/\D/g, "").length >= 7 &&
      value.replace(/\D/g, "").length <= 15,
    "Enter a phone number with 7 to 15 digits.",
  ),
});
export const OrderDeliverySchema = z.strictObject({
  addressLine1: required("your street address", 180),
  addressLine2: optional(180),
  city: required("your city", 100),
  region: optional(100),
  postalCode: optional(25),
  country: required("your country", 100),
});

export const LegacyCreateOrderRequestSchema = z
  .strictObject({
    idempotencyKey: z.uuid({ version: "v4" }),
    customer: OrderContactSchema,
    delivery: OrderDeliverySchema,
    customerNote: optional(500),
    items: z
      .array(z.strictObject({ productId: objectIdSchema, quantity, expectedPricePaisa: price }))
      .min(1, "Add at least one watch.")
      .max(50, "Submit up to 50 different watches per order request."),
  })
  .refine(({ items }) => new Set(items.map(({ productId }) => productId)).size === items.length, {
    path: ["items"],
    message: "Each watch can appear only once.",
  });
export const CreateOrderRequestSchema = LegacyCreateOrderRequestSchema.safeExtend({
  expectedDeliveryFeePaisa: PaisaSchema,
  expectedDeliveryPolicyRevision: z.number().int().positive(),
});

export const OrderCreatedResponseSchema = z.object({
  data: z.object({
    reference: OrderReferenceSchema,
    status: z.string(),
    submittedAt: z.iso.datetime(),
    currency: z.literal("PKR"),
    subtotalPaisa: price,
    deliveryFeePaisa: price.nullable(),
    totalPaisa: price,
    deliveryPolicyRevision: z.number().int().positive().nullable(),
    taxInclusive: z.boolean().nullable(),
    items: z.array(z.object({ name: z.string(), pricePaisa: price, quantity })),
  }),
});
export const OrderConfirmationResponseSchema = z.object({
  data: OrderCreatedResponseSchema.shape.data.extend({
    reservationManaged: z.boolean(),
  }),
});

export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;
export type OrderConfirmation = z.infer<typeof OrderConfirmationResponseSchema>["data"];
