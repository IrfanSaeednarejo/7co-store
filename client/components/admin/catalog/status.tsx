import { catalogStatusLabels, type CatalogStatusSchema } from "@sevenco/shared";
import type { z } from "zod";

export function PublicationStatus({ status }: { status: z.infer<typeof CatalogStatusSchema> }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${status === "active" ? "border-success text-success" : "border-muted text-secondary"}`}
    >
      {catalogStatusLabels[status]}
    </span>
  );
}
