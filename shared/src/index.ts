import { z } from "zod";
import { DeliveryQuoteSchema } from "./delivery.js";
export * from "./catalog.js";
export * from "./orders.js";
export * from "./admin-auth.js";
export * from "./admin-orders.js";
export * from "./admin-catalog.js";
export * from "./inventory.js";
export * from "./delivery.js";
export * from "./shipment.js";
export * from "./reporting.js";

export const HealthDataSchema = z.object({
  status: z.literal("ok"),
  service: z.literal("sevenco-store-api"),
});

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
    currentPricing: z.lazy(() => DeliveryQuoteSchema).optional(),
    requestId: z.string(),
  }),
});

export type HealthData = z.infer<typeof HealthDataSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
