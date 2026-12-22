import {
  InventoryHistoryResponseSchema,
  InventoryListResponseSchema,
  InventoryResponseSchema,
  InventorySummaryResponseSchema,
  InventoryReservationsResponseSchema,
  ReconciliationResponseSchema,
} from "@sevenco/shared";
import { adminRead } from "./admin-orders";

export const getInventorySummary = () =>
  adminRead("inventory/summary", InventorySummaryResponseSchema);
export const getReconciliation = () => adminRead("reconciliation", ReconciliationResponseSchema);
export const getInventoryList = (search: string) =>
  adminRead(`inventory?${search}`, InventoryListResponseSchema);
export const getInventoryRecord = (id: string) =>
  adminRead(`inventory/${encodeURIComponent(id)}`, InventoryResponseSchema);
export const getInventoryHistory = (id: string, page = 1) =>
  adminRead(
    `inventory/${encodeURIComponent(id)}/history?page=${page}`,
    InventoryHistoryResponseSchema,
  );
export const getInventoryReservations = (id: string) =>
  adminRead(
    `inventory/${encodeURIComponent(id)}/reservations`,
    InventoryReservationsResponseSchema,
  );
