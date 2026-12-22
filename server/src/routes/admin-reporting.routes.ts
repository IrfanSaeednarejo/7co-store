import { Router } from "express";
import { ReportQuerySchema } from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { OrderRequest } from "../models/order-request.js";
import { Shipment } from "../models/shipment.js";
import { InventoryReservation } from "../models/inventory-reservation.js";

export const adminReportingRouter = Router();
adminReportingRouter.get("/reporting", async (request, response) => {
  const parsed = ReportQuerySchema.safeParse(request.query);
  if (!parsed.success) throw new HttpError(400, "INVALID_REPORT_QUERY", "Check the report dates.");
  const { from, to } = parsed.data;
  const start = from ? new Date(`${from}T00:00:00+05:00`) : undefined;
  const end = to ? new Date(new Date(`${to}T00:00:00+05:00`).getTime() + 86400000) : undefined;
  const range = { ...(start ? { $gte: start } : {}), ...(end ? { $lt: end } : {}) };
  const dated = Object.keys(range).length > 0;
  const event = (status: string) => OrderRequest.countDocuments({ statusHistory: { $elemMatch: { to: status, ...(dated ? { at: range } : {}) } } }).maxTimeMS(10000);
  const [orders, reviewed, confirmed, cancelled, dispatched, delivered, failed, returns, active] = await Promise.all([
    OrderRequest.aggregate<{ accepted: number; merchandise: number; delivery: number; unknown: number; fulfilled: number }>([
      ...(dated ? [{ $match: { submittedAt: range } }] : []),
      { $group: { _id: null, accepted: { $sum: 1 }, merchandise: { $sum: { $ifNull: ["$subtotalPaisa", "$totalPaisa"] } },
        delivery: { $sum: { $ifNull: ["$deliveryFeePaisa", 0] } },
        unknown: { $sum: { $cond: [{ $eq: [{ $ifNull: ["$deliveryFeePaisa", null] }, null] }, 1, 0] } },
        fulfilled: { $sum: { $cond: [{ $eq: ["$status", "fulfilled"] }, "$totalPaisa", 0] } } } },
    ]).option({ maxTimeMS: 10000 }),
    event("reviewed"), event("confirmed"), event("cancelled"),
    Shipment.countDocuments(dated ? { dispatchedAt: range } : { dispatchedAt: { $exists: true } }).maxTimeMS(10000),
    Shipment.countDocuments(dated ? { deliveredAt: range } : { deliveredAt: { $exists: true } }).maxTimeMS(10000),
    Shipment.countDocuments(dated ? { failedAt: range } : { failedAt: { $exists: true } }).maxTimeMS(10000),
    Shipment.aggregate<{ returnedUnits: number; sellableReturnedUnits: number }>([
      { $unwind: "$returns" }, ...(dated ? [{ $match: { "returns.at": range } }] : []),
      { $unwind: "$returns.lines" },
      { $group: { _id: null, returnedUnits: { $sum: "$returns.lines.received" }, sellableReturnedUnits: { $sum: "$returns.lines.sellable" } } },
    ]).option({ maxTimeMS: 10000 }),
    InventoryReservation.aggregate<{ count: number; units: number }>([
      { $match: { status: "active" } }, { $group: { _id: null, count: { $sum: 1 }, units: { $sum: "$quantity" } } },
    ]).option({ maxTimeMS: 10000 }),
  ]);
  const row = orders[0];
  const values = [row?.accepted ?? 0, row?.merchandise ?? 0, row?.delivery ?? 0, row?.unknown ?? 0, row?.fulfilled ?? 0,
    reviewed, confirmed, cancelled, dispatched, delivered, failed, returns[0]?.returnedUnits ?? 0,
    returns[0]?.sellableReturnedUnits ?? 0, active[0]?.count ?? 0, active[0]?.units ?? 0];
  if (!values.every((value) => Number.isSafeInteger(value) && value >= 0))
    throw new HttpError(503, "REPORT_UNAVAILABLE", "Report totals are unavailable.");
  response.json({ data: { from: from ?? null, to: to ?? null,
    accepted: row?.accepted ?? 0, reviewed, confirmed, cancelled, dispatched, delivered, failed,
    returnedUnits: returns[0]?.returnedUnits ?? 0, sellableReturnedUnits: returns[0]?.sellableReturnedUnits ?? 0,
    activeReservationCount: active[0]?.count ?? 0, activeReservedUnits: active[0]?.units ?? 0,
    acceptedMerchandisePaisa: row?.merchandise ?? 0, recordedDeliveryPaisa: row?.delivery ?? 0,
    unknownDeliveryCount: row?.unknown ?? 0, fulfilledOrderValuePaisa: row?.fulfilled ?? 0 } });
});
