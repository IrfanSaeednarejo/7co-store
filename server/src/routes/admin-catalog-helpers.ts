import mongoose from "mongoose";
import type { ErrorRequestHandler } from "express";
import type { z } from "zod";
import { objectIdSchema } from "@sevenco/shared";
import { HttpError, type FieldErrors } from "../errors/http-error.js";
import { logger } from "../lib/logger.js";

export const missingCatalogRecord = () =>
  new HttpError(404, "CATALOG_RECORD_NOT_FOUND", "This catalog record was not found.");
export const staleCatalogRecord = () =>
  new HttpError(
    409,
    "CATALOG_STALE",
    "This record changed in another session. Reload it before saving again.",
  );

export function catalogId(value: unknown) {
  const result = objectIdSchema.safeParse(value);
  if (!result.success) throw missingCatalogRecord();
  return result.data;
}

export function validateCatalog<S extends z.ZodType>(
  schema: S,
  input: unknown,
  status = 422,
): z.output<S> {
  const checked = schema.safeParse(input);
  if (checked.success) return checked.data;
  const fields: FieldErrors = {};
  for (const problem of checked.error.issues) {
    (fields[String(problem.path[0] ?? "_form")] ??= []).push(problem.message);
  }
  throw new HttpError(status, "INVALID_CATALOG_INPUT", "Check the catalog fields.", fields);
}

export function escapeSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const revisionMatch = (revision: number) => (revision === 0 ? { $in: [0, null] } : revision);
export const pageMeta = (totalItems: number, page: number, pageSize: number) => {
  const totalPages = Math.ceil(totalItems / pageSize);
  return { totalItems, totalPages, page: Math.min(page, Math.max(1, totalPages)) };
};

export const catalogErrors: ErrorRequestHandler = (error: unknown, request, _response, next) => {
  if (error instanceof HttpError) return next(error);
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    const field = error.keyPattern?.sku ? "sku" : "slug";
    return next(
      new HttpError(409, "CATALOG_DUPLICATE", "That catalog identifier is already in use.", {
        [field]: [field === "sku" ? "Use a unique SKU." : "Use a unique slug."],
      }),
    );
  }
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 20) {
    return next(
      new HttpError(
        503,
        "CATALOG_REPLICA_REQUIRED",
        "Catalog edits require a MongoDB replica set.",
      ),
    );
  }
  logger.error(
    { requestId: request.id, type: error instanceof Error ? error.name : "Unknown" },
    "Admin catalog operation failed",
  );
  next(
    new HttpError(
      503,
      "ADMIN_CATALOG_UNAVAILABLE",
      "Couldn’t complete the catalog operation. Try again.",
    ),
  );
};
