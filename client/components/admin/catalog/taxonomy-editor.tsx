"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CatalogStatusSchema,
  catalogStatusLabels,
  TaxonomyInputSchema,
  type AdminTaxonomy,
} from "@sevenco/shared";
import { Dialog } from "../../ui/dialog";
import { Button } from "../../ui/primitives";
import { TextField } from "../../ui/text-field";
import { CatalogSelect } from "./filters";
import { actionMessage, catalogAction, fieldMessage } from "./actions";

export function TaxonomyEditor({
  kind,
  singular,
  csrfToken,
  entry,
}: {
  kind: "categories" | "brands";
  singular: string;
  csrfToken: string;
  entry?: AdminTaxonomy;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(entry?.slug ?? "");
  const [editedSlug, setEditedSlug] = useState(Boolean(entry));
  const [failure, setFailure] = useState<unknown>();
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const message = (name: string) => invalid[name] ?? fieldMessage(failure, name);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const parsed = TaxonomyInputSchema.safeParse({
      name: values.get("name"),
      slug,
      description: values.get("description"),
      status: values.get("status"),
      sortOrder: Number(values.get("sortOrder")),
    });
    setFailure(undefined);
    if (!parsed.success) {
      setInvalid(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        ),
      );
      return;
    }
    setInvalid({});
    lock.current = true;
    setPending(true);
    try {
      await catalogAction(
        entry ? `${kind}/${entry.id}` : kind,
        csrfToken,
        entry ? "PATCH" : "POST",
        entry ? { ...parsed.data, revision: entry.revision } : parsed.data,
      );
      if (!entry) {
        form.reset();
        setSlug("");
        setEditedSlug(false);
      }
      form.closest("dialog")?.close();
      router.refresh();
    } catch (error) {
      setFailure(error);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog
      trigger={entry ? "Edit" : `New ${singular}`}
      title={entry ? `Edit ${entry.name}` : `New ${singular}`}
    >
      <form method="post" onSubmit={(event) => void save(event)} className="space-y-4">
        {failure !== undefined && (
          <p role="alert" className="text-sm text-error">
            {actionMessage(failure)}
          </p>
        )}
        <TextField
          name="name"
          label="Name"
          required
          maxLength={120}
          defaultValue={entry?.name}
          error={message("name")}
          onChange={(event) => {
            if (!editedSlug)
              setSlug(
                event.target.value
                  .toLowerCase()
                  .normalize("NFKD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .slice(0, 120)
                  .replace(/-$/, ""),
              );
          }}
        />
        <TextField
          name="slug"
          label="Slug"
          required
          maxLength={120}
          value={slug}
          error={message("slug")}
          onChange={(event) => {
            setSlug(event.target.value);
            setEditedSlug(true);
          }}
        />
        <label className="block space-y-2 text-sm font-medium">
          <span>Description (optional)</span>
          <textarea
            name="description"
            maxLength={2000}
            defaultValue={entry?.description}
            className="w-full rounded-control border border-muted bg-canvas p-3"
            rows={3}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <CatalogSelect name="status" label="Publication status" value={entry?.status ?? "draft"}>
            {CatalogStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {catalogStatusLabels[status]}
              </option>
            ))}
          </CatalogSelect>
          <TextField
            name="sortOrder"
            label="Sort order"
            type="number"
            min={0}
            max={1000000}
            defaultValue={entry?.sortOrder ?? 0}
            error={message("sortOrder")}
            hint="Lower numbers appear first."
          />
        </div>
        <Button type="submit" pending={pending}>
          Save {singular}
        </Button>
      </form>
    </Dialog>
  );
}
