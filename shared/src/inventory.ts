import { z } from "zod";
import { objectIdSchema } from "./orders.js";

const units = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const signedUnits = z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const revision = units;
export const InventoryStatusSchema = z.enum([
  "awaiting-reconciliation",
  "in-stock",
  "low-stock",
  "out-of-stock",
]);
export const InventoryQuerySchema = z.strictObject({
  q: z.string().trim().max(80).optional(),
  category: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
  status: z.preprocess(
    (value) => (value === "" ? undefined : value),
    InventoryStatusSchema.optional(),
  ),
  sort: z.enum(["name", "sku", "available-asc", "available-desc", "adjusted"]).default("name"),
  page: z
    .string()
    .regex(/^\d{1,7}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(1000000))
    .default(1),
  pageSize: z
    .string()
    .regex(/^\d{1,2}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(50))
    .default(20),
});
const operation = { mutationId: z.uuid({ version: "v4" }), revision };
export const OpeningBalanceSchema = z.strictObject({
  ...operation,
  physicalStock: units,
  reason: z.string().trim().min(3).max(500),
});
export const StockAdjustmentSchema = z
  .strictObject({
    ...operation,
    delta: signedUnits.refine((value) => value !== 0, "Enter a nonzero adjustment."),
    type: z.enum(["restock", "manual-correction", "damaged-removal", "other"]),
    reason: z.string().trim().min(3).max(500),
  })
  .superRefine((input, context) => {
    if (
      (input.type === "restock" && input.delta < 0) ||
      (input.type === "damaged-removal" && input.delta > 0)
    )
      context.addIssue({
        code: "custom",
        path: ["delta"],
        message: "The adjustment direction does not match its type.",
      });
  });
export const InventoryRecordSchema = z.object({
  id: objectIdSchema,
  name: z.string(),
  sku: z.string(),
  slug: z.string(),
  category: z.string().nullable(),
  image: z.string().nullable(),
  publicationStatus: z.string(),
  legacyQuantity: units.nullable(),
  reconciled: z.boolean(),
  revision,
  physicalStock: units,
  reservedStock: units,
  availableStock: units,
  status: InventoryStatusSchema,
  lastAdjustmentAt: z.iso.datetime().nullable(),
});
export const InventoryMovementSchema = z.object({
  id: objectIdSchema,
  productId: objectIdSchema,
  sku: z.string(),
  mutationId: z.uuid(),
  type: z.enum([
    "opening-balance",
    "restock",
    "manual-correction",
    "damaged-removal",
    "other",
    "reservation",
    "release",
    "dispatch",
    "return",
  ]),
  previousPhysical: units,
  physicalStock: units,
  previousReserved: units,
  reservedStock: units,
  delta: signedUnits,
  reason: z.string(),
  actor: z.object({
    id: objectIdSchema,
    displayName: z.string(),
    source: z.enum(["staff", "system"]).optional(),
  }),
  at: z.iso.datetime(),
  revision,
  relatedReference: z.string().optional(),
  relatedReservationId: objectIdSchema.optional(),
});
export const InventoryResponseSchema = z.object({ data: InventoryRecordSchema });
export const InventoryActionResponseSchema = z.object({
  data: z.object({ inventory: InventoryRecordSchema, movement: InventoryMovementSchema }),
});
export const InventoryListResponseSchema = z.object({
  data: z.array(InventoryRecordSchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: units,
    totalPages: units,
  }),
});
export const InventoryHistoryResponseSchema = z.object({
  data: z.array(InventoryMovementSchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: units,
    totalPages: units,
  }),
});
export const InventorySummaryResponseSchema = z.object({
  data: z.object({
    totalSkus: units,
    physicalUnits: units,
    reservedUnits: units,
    availableUnits: units,
    lowStockProducts: units,
    outOfStockProducts: units,
    awaitingReconciliation: units,
    lowStockThreshold: units,
  }),
});
export const ReconciliationResponseSchema = z.object({ data: z.object({
  awaitingOpening: z.object({ count: units, products: z.array(z.object({ id: objectIdSchema, name: z.string(), sku: z.string() })) }),
  discrepancies: z.object({ count: units, products: z.array(z.object({ id: objectIdSchema, name: z.string(), sku: z.string(), reservedUnits: units, activeUnits: units, difference: z.number().int() })) }),
  invalidBalances: z.object({ count: units, products: z.array(z.object({ id: objectIdSchema, name: z.string(), sku: z.string() })) }),
  orphanedAllocations: z.object({ count: units, allocations: z.array(z.object({ id: objectIdSchema, productId: objectIdSchema, orderId: objectIdSchema, quantity: units })) }),
  duplicateAllocations: z.object({ count: units, groups: z.array(z.object({ productId: objectIdSchema, orderId: objectIdSchema, count: units })) }),
  legacyCommitments: z.object({ count: units, orders: z.array(z.object({ id: objectIdSchema, reference: z.string(), status: z.string(), submittedAt: z.iso.datetime() })) }),
}) });
export const InventoryReservationsResponseSchema = z.object({
  data: z.array(
    z.object({
      id: objectIdSchema,
      orderId: objectIdSchema,
      reference: z.string(),
      quantity: units,
      createdAt: z.iso.datetime(),
      status: z.enum(["active", "released", "consumed"]),
      releasedAt: z.iso.datetime().nullable(),
    }),
  ),
  meta: z.object({ activeUnits: units, balanceMatchesAllocations: z.boolean() }),
});
export type InventoryRecord = z.infer<typeof InventoryRecordSchema>;
export type InventoryQuery = z.infer<typeof InventoryQuerySchema>;
