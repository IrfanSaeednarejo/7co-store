"use client";

import { ApiErrorSchema } from "@sevenco/shared";
import type { z } from "zod";

export class CatalogActionError extends Error {
  constructor(
    message: string,
    public readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

export async function catalogAction<S extends z.ZodType>(
  path: string,
  csrfToken: string,
  method: "POST" | "PATCH" | "DELETE",
  body: unknown,
  schema?: S,
): Promise<z.output<S> | undefined> {
  const response = await fetch(`/api/admin/catalog/${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22000),
  });
  if (response.status === 204) return undefined;
  const data: unknown = await response.json();
  if (!response.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    if (parsed.success)
      throw new CatalogActionError(parsed.data.error.message, parsed.data.error.fieldErrors);
    throw new CatalogActionError("Couldn’t save the catalog change. Try again.");
  }
  return schema?.parse(data);
}
export function actionMessage(error: unknown) {
  return error instanceof CatalogActionError
    ? error.message
    : "Couldn’t confirm the catalog change. Try again.";
}
export function fieldMessage(error: unknown, name: string) {
  return error instanceof CatalogActionError ? error.fields[name]?.[0] : undefined;
}
