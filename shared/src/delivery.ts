import { z } from "zod";

export const PaisaSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const DeliveryQuoteSchema = z.object({
  currency: z.literal("PKR"),
  deliveryFeePaisa: PaisaSchema,
  supportedCountry: z.literal("Pakistan"),
  taxInclusive: z.literal(true),
  revision: z.number().int().positive(),
});
export const PublicDeliveryQuoteResponseSchema = z.object({ data: DeliveryQuoteSchema });
export const AdminDeliveryPolicyResponseSchema = z.object({
  data: DeliveryQuoteSchema.extend({
    updatedAt: z.iso.datetime(),
    updatedBy: z.string(),
  }).nullable(),
});
export const DeliveryInitializeSchema = z.strictObject({
  mutationId: z.uuid({ version: "v4" }),
  reason: z.string().trim().min(1).max(500),
});
export const DeliveryUpdateSchema = DeliveryInitializeSchema.extend({
  expectedRevision: z.number().int().positive(),
  deliveryFeePaisa: PaisaSchema,
});
export type DeliveryQuote = z.infer<typeof DeliveryQuoteSchema>;
