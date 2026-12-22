import { z } from "zod";

const units = z.number().int().nonnegative();
export const ReportQuerySchema = z.strictObject({
  from: z.preprocess((value) => value === "" ? undefined : value, z.iso.date().optional()),
  to: z.preprocess((value) => value === "" ? undefined : value, z.iso.date().optional()),
})
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], message: "End date must follow start date." });
export const ReportResponseSchema = z.object({ data: z.object({
  from: z.string().nullable(), to: z.string().nullable(),
  accepted: units, reviewed: units, confirmed: units, cancelled: units,
  dispatched: units, delivered: units, failed: units,
  returnedUnits: units, sellableReturnedUnits: units,
  activeReservationCount: units, activeReservedUnits: units,
  acceptedMerchandisePaisa: units, recordedDeliveryPaisa: units,
  unknownDeliveryCount: units, fulfilledOrderValuePaisa: units,
}) });
