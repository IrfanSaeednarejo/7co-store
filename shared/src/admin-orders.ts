import { z } from "zod";
import { objectIdSchema, OrderReferenceSchema } from "./orders.js";

export const OrderStatusSchema = z.enum(["new", "reviewed", "confirmed", "fulfilled", "cancelled"]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
export const orderStatusLabels: Record<OrderStatus, string> = {
  new: "New",
  reviewed: "Reviewed",
  confirmed: "Confirmed",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};
export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ["reviewed", "cancelled"],
  reviewed: ["confirmed", "cancelled"],
  confirmed: ["fulfilled", "cancelled"],
  fulfilled: [],
  cancelled: [],
};

export const OrderSearchSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^SV-[0-9A-F]{1,32}$/, "Enter an order reference starting with SV-.");
const bounded = (max: number) =>
  z
    .string()
    .regex(/^\d{1,7}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max));
export const AdminOrdersQuerySchema = z
  .strictObject({
    q: OrderSearchSchema.optional(),
    status: OrderStatusSchema.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: bounded(1000000).default(1),
    pageSize: bounded(50).default(20),
    sort: z.enum(["newest", "oldest"]).default("newest"),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ["to"],
    message: "Use an end date on or after the start date.",
  });
export type AdminOrdersQuery = z.infer<typeof AdminOrdersQuerySchema>;

const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const summary = z.object({
  id: objectIdSchema,
  reference: OrderReferenceSchema,
  status: OrderStatusSchema,
  submittedAt: z.iso.datetime(),
  customerName: z.string(),
  itemCount: z.number().int().nonnegative(),
  totalPaisa: money,
  currency: z.literal("PKR"),
  reservationManaged: z.boolean(),
  pendingAgeMinutes: z.number().int().nonnegative().nullable(),
});
const actor = z.object({ id: objectIdSchema, displayName: z.string() });
const entry = z.object({ id: z.uuid(), at: z.iso.datetime(), actor });
const note = entry.extend({ note: z.string() });
const transition = entry.extend({
  from: OrderStatusSchema,
  to: OrderStatusSchema,
  note: z.string().optional(),
});

export const AdminOrdersResponseSchema = z.object({
  data: z.array(summary),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});
export const AdminOrderResponseSchema = z.object({
  data: summary.extend({
    shipmentId: objectIdSchema.nullable(),
    shipmentStatus: z.string().nullable(),
    subtotalPaisa: money,
    deliveryFeePaisa: money.nullable(),
    deliveryPolicyRevision: z.number().int().positive().nullable(),
    taxInclusive: z.boolean().nullable(),
    reservationStatus: z.enum(["legacy", "active", "released", "consumed", "discrepancy"]),
    reservations: z.array(
      z.object({
        id: objectIdSchema,
        productId: objectIdSchema,
        sku: z.string(),
        quantity: z.number().int().positive(),
        status: z.enum(["active", "released", "consumed"]),
        createdAt: z.iso.datetime(),
        createdMutationId: z.uuid(),
        releasedAt: z.iso.datetime().nullable(),
        releaseMutationId: z.uuid().nullable(),
        releaseReason: z.string().nullable(),
        consumedAt: z.iso.datetime().nullable(),
        consumeMutationId: z.string().nullable(),
      }),
    ),
    customer: z.object({ fullName: z.string(), email: z.string(), phone: z.string() }),
    delivery: z.object({
      addressLine1: z.string(),
      addressLine2: z.string().optional(),
      city: z.string(),
      region: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string(),
    }),
    customerNote: z.string().optional(),
    items: z.array(
      z.object({
        name: z.string(),
        sku: z.string(),
        quantity: z.number().int().positive(),
        pricePaisa: money,
      }),
    ),
    staffNotes: z.array(note),
    statusHistory: z.array(transition),
  }),
});
export const AdminOrderCountsSchema = z.object({
  data: z.record(OrderStatusSchema, z.number().int().nonnegative()),
});
export const AdminStatusUpdateSchema = z
  .strictObject({
    mutationId: z.uuid({ version: "v4" }),
    from: OrderStatusSchema,
    to: OrderStatusSchema,
    note: z.string().trim().max(1000).optional(),
  })
  .superRefine((input, context) => {
    if (input.to === "cancelled" && (!input.note || input.note.length < 3))
      context.addIssue({
        code: "custom",
        path: ["note"],
        message: "Enter a cancellation reason of at least 3 characters.",
      });
  });
export const AdminNoteCreateSchema = z.strictObject({
  mutationId: z.uuid({ version: "v4" }),
  note: z.string().trim().min(1, "Enter a staff note.").max(1000),
});

export type AdminOrdersResponse = z.infer<typeof AdminOrdersResponseSchema>;
export type AdminOrder = z.infer<typeof AdminOrderResponseSchema>["data"];
