import { z } from "zod";
import { objectIdSchema } from "./orders.js";

export const ShipmentStatusSchema = z.enum(["preparing", "dispatched", "in-transit", "delivered", "delivery-failed", "returned"]);
export const ShipmentQueueQuerySchema = z.strictObject({
  q: z.string().trim().toUpperCase().max(100).optional(),
  status: z.preprocess((value) => value === "" ? undefined : value, z.enum(["preparing", "dispatched", "in-transit", "delivered", "delivery-failed", "returned", "cancelled"]).optional()),
  returns: z.preprocess((value) => value === "" ? undefined : value, z.enum(["partial", "complete"]).optional()),
  from: z.preprocess((value) => value === "" ? undefined : value, z.iso.date().optional()),
  to: z.preprocess((value) => value === "" ? undefined : value, z.iso.date().optional()),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  page: z.string().regex(/^\d{1,7}$/).transform(Number).pipe(z.number().int().min(1).max(1000000)).default(1),
}).refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], message: "End date must follow start date." });
export const ShipmentPreparationSchema = z.strictObject({
  mutationId: z.uuid({ version: "v4" }),
  method: z.enum(["courier", "manual"]),
  courierName: z.string().trim().min(2).max(100).optional(),
  trackingNumber: z.string().trim().min(3).max(100).optional(),
  manualDetails: z.string().trim().min(5).max(500).optional(),
  internalNotes: z.string().trim().max(1000).optional(),
}).superRefine((value, context) => {
  if (value.method === "courier" && (!value.courierName || !value.trackingNumber)) context.addIssue({ code: "custom", path: ["trackingNumber"], message: "Enter the courier and tracking number." });
  if (value.method === "courier" && value.manualDetails) context.addIssue({ code: "custom", path: ["manualDetails"], message: "Courier shipment cannot have manual delivery details." });
  if (value.method === "manual" && !value.manualDetails) context.addIssue({ code: "custom", path: ["manualDetails"], message: "Enter manual delivery details." });
  if (value.method === "manual" && (value.courierName || value.trackingNumber)) context.addIssue({ code: "custom", path: ["method"], message: "Manual delivery cannot have courier details." });
});
export const ShipmentTransitionSchema = z.strictObject({
  mutationId: z.uuid({ version: "v4" }),
  expectedRevision: z.number().int().positive(),
  from: ShipmentStatusSchema,
  to: ShipmentStatusSchema,
  failureReason: z.string().trim().min(3).max(1000).optional(),
}).superRefine((value, context) => {
  if (value.to === "delivery-failed" && !value.failureReason) context.addIssue({ code: "custom", path: ["failureReason"], message: "Enter an internal failure reason." });
});
export const ReturnReceiptSchema = z.strictObject({
  mutationId: z.uuid({ version: "v4" }),
  expectedRevision: z.number().int().positive(),
  reason: z.string().trim().min(3).max(1000),
  lines: z.array(z.strictObject({ productId: objectIdSchema, received: z.number().int().positive().safe(), sellable: z.number().int().nonnegative().safe(), unsellable: z.number().int().nonnegative().safe() })).min(1),
});

export const TrackingResponseSchema = z.object({ data: z.object({
  reference: z.string(), requestStatus: z.string(), submittedAt: z.coerce.date(),
  currency: z.literal("PKR"), subtotalPaisa: z.number(), deliveryFeePaisa: z.number().nullable(),
  totalPaisa: z.number(), items: z.array(z.object({ name: z.string(), pricePaisa: z.number(), quantity: z.number() })),
  shipment: z.object({
    status: z.string(), method: z.enum(["courier", "manual"]), courierName: z.string().nullable(),
    trackingNumber: z.string().nullable(), preparedAt: z.coerce.date(), dispatchedAt: z.coerce.date().nullable(),
    deliveredAt: z.coerce.date().nullable(), failedAt: z.coerce.date().nullable(), returnedAt: z.coerce.date().nullable(),
    returnedUnits: z.number(), events: z.array(z.object({ status: z.string(), at: z.coerce.date() })),
  }).nullable(),
}) });
