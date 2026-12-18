"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AdminCatalogOptionsSchema,
  AdminProductResponseSchema,
  CatalogStatusSchema,
  catalogStatusLabels,
  ProductInputSchema,
  type AdminProduct,
} from "@sevenco/shared";
import type { z } from "zod";
import { rupees, toPaisa } from "../../../app/catalog/query";
import { Button, StatusPanel } from "../../ui/primitives";
import { TextField } from "../../ui/text-field";
import { adminLink } from "../order-ui";
import { CatalogSelect } from "./filters";
import { ProductImages, type ProductImage } from "./images";
import { actionMessage, catalogAction, fieldMessage } from "./actions";

type Options = z.infer<typeof AdminCatalogOptionsSchema>["data"];
const textarea = "mt-2 w-full rounded-control border border-muted bg-canvas p-3 text-primary";

export function ProductForm({
  initial,
  options,
  csrfToken,
}: {
  initial?: AdminProduct;
  options: Options;
  csrfToken: string;
}) {
  const router = useRouter();
  const locked = useRef(false);
  const nextSpec = useRef(initial?.specifications.length ?? 0);
  const [record, setRecord] = useState(initial);
  const [specs, setSpecs] = useState(
    (initial?.specifications ?? []).map((row, key) => ({ ...row, key })),
  );
  const [images, setImages] = useState<ProductImage[]>(initial?.images ?? []);
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [customSlug, setCustomSlug] = useState(Boolean(initial));
  const [tracking, setTracking] = useState(initial?.inventory.trackQuantity ?? false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState("");
  const [failure, setFailure] = useState<unknown>();
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  const problem = (field: string) => invalid[field] ?? fieldMessage(failure, field);
  const needsGuard = dirty || uploading || saving;

  useEffect(() => {
    if (!needsGuard) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const click = (event: MouseEvent) => {
      if (
        !(event.target instanceof Element) ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.href === location.href
      )
        return;
      if (!window.confirm("Leave this page? Unsaved product changes will be lost."))
        event.preventDefault();
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [needsGuard]);

  function changed() {
    setDirty(true);
    setSuccess("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || uploading) return;
    setFailure(undefined);
    setSuccess("");
    const form = new FormData(event.currentTarget);
    const read = (field: string) => String(form.get(field) ?? "");
    const price = toPaisa(read("price").trim());
    const parsed = ProductInputSchema.safeParse({
      name: read("name"),
      slug,
      sku: read("sku"),
      shortDescription: read("shortDescription"),
      description: read("description"),
      pricePaisa: price,
      brandId: read("brandId"),
      categoryIds: form.getAll("categoryIds"),
      featuredRank: read("featuredRank").trim() ? Number(read("featuredRank")) : null,
      specifications: specs.map(({ name, value }) => ({ name, value })),
      images: images.map(({ publicId, alt }) => ({ publicId, alt })),
      inventory: { trackQuantity: tracking, quantity: tracking ? Number(read("quantity")) : 0 },
      status: read("status"),
    });
    if (!parsed.success) {
      const fields = Object.fromEntries(
        parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
      );
      if (price === undefined)
        fields.pricePaisa = "Enter an amount in PKR with up to two decimal places.";
      if (fields.inventory) fields.inventory = "Use a whole quantity of zero or more.";
      setInvalid(fields);
      return;
    }
    setInvalid({});
    locked.current = true;
    setSaving(true);
    try {
      const result = await catalogAction(
        record ? `products/${record.id}` : "products",
        csrfToken,
        record ? "PATCH" : "POST",
        record ? { ...parsed.data, revision: record.revision } : parsed.data,
        AdminProductResponseSchema,
      );
      if (!result) throw new Error("Missing product response.");
      setRecord(result.data);
      setDirty(false);
      setSuccess("Product saved.");
      if (!record) router.replace(`/admin/products/${result.data.id}/edit`);
    } catch (error) {
      setFailure(error);
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => void save(event)}
      onChange={changed}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      <div className="min-w-0 space-y-6">
        {(failure !== undefined || Object.keys(invalid).length > 0) && (
          <StatusPanel
            title={failure !== undefined ? actionMessage(failure) : "Check the highlighted fields."}
            error
          />
        )}
        <fieldset
          disabled={saving}
          className="min-w-0 space-y-4 rounded-card border border-interactive bg-surface p-4 sm:p-5"
        >
          <legend className="px-1 text-lg font-semibold">Product information</legend>
          <TextField
            name="name"
            label="Product name"
            required
            maxLength={140}
            defaultValue={initial?.name}
            error={problem("name")}
            onChange={(event) => {
              if (!customSlug)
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
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              name="slug"
              label="Slug"
              required
              maxLength={120}
              value={slug}
              error={problem("slug")}
              onChange={(event) => {
                setSlug(event.target.value);
                setCustomSlug(true);
              }}
            />
            <TextField
              name="sku"
              label="SKU"
              required
              maxLength={80}
              defaultValue={initial?.sku}
              error={problem("sku")}
            />
          </div>
          <TextField
            name="shortDescription"
            label="Short description"
            maxLength={300}
            defaultValue={initial?.shortDescription}
            error={problem("shortDescription")}
          />
          <label className="block text-sm font-medium">
            <span>Product description</span>
            <textarea
              name="description"
              rows={5}
              maxLength={8000}
              defaultValue={initial?.description}
              className={textarea}
            />
          </label>
          {problem("description") && (
            <p role="alert" className="text-sm text-error">
              {problem("description")}
            </p>
          )}
        </fieldset>
        <fieldset
          disabled={saving}
          className="min-w-0 space-y-4 rounded-card border border-interactive bg-surface p-4 sm:p-5"
        >
          <legend className="px-1 text-lg font-semibold">Price and inventory</legend>
          <TextField
            name="price"
            label="Price in PKR"
            inputMode="decimal"
            required
            defaultValue={initial ? rupees(initial.pricePaisa) : ""}
            error={problem("pricePaisa")}
            hint="Use up to two decimal places."
          />
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="track"
              checked={tracking}
              onChange={(event) => setTracking(event.target.checked)}
            />{" "}
            Track stock quantity
          </label>
          <TextField
            name="quantity"
            label="Stock quantity"
            type="number"
            min={0}
            step={1}
            defaultValue={initial?.inventory.quantity ?? 0}
            disabled={!tracking}
            error={problem("inventory")}
          />
        </fieldset>
        <fieldset
          disabled={saving}
          className="min-w-0 space-y-4 rounded-card border border-interactive bg-surface p-4 sm:p-5"
        >
          <legend className="px-1 text-lg font-semibold">Organization and publication</legend>
          <CatalogSelect name="brandId" label="Brand" required value={initial?.brandId}>
            <option value="">Choose a brand</option>
            {options.brands
              .filter((brand) => brand.status !== "archived" || brand.id === initial?.brandId)
              .map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                  {brand.status !== "active" ? ` (${brand.status})` : ""}
                </option>
              ))}
          </CatalogSelect>
          {problem("brandId") && (
            <p role="alert" className="text-sm text-error">
              {problem("brandId")}
            </p>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Categories</legend>
            <div className="max-h-52 overflow-auto rounded-control border border-interactive px-3">
              {options.categories
                .filter(
                  (item) => item.status !== "archived" || initial?.categoryIds.includes(item.id),
                )
                .map((item) => (
                  <label key={item.id} className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      name="categoryIds"
                      value={item.id}
                      defaultChecked={initial?.categoryIds.includes(item.id)}
                    />
                    {item.name}
                    {item.status !== "active" && ` (${item.status})`}
                  </label>
                ))}
              {!options.categories.length && (
                <p className="py-3 text-sm text-secondary">Create a category before publishing.</p>
              )}
            </div>
            {problem("categoryIds") && (
              <p role="alert" className="mt-2 text-sm text-error">
                {problem("categoryIds")}
              </p>
            )}
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <CatalogSelect
              name="status"
              label="Publication status"
              value={initial?.status ?? "draft"}
            >
              {CatalogStatusSchema.options
                .filter((status) => status !== "archived" || initial?.status === "archived")
                .map((status) => (
                  <option key={status} value={status}>
                    {catalogStatusLabels[status]}
                  </option>
                ))}
            </CatalogSelect>
            <TextField
              type="number"
              min={0}
              max={1000000}
              step={1}
              name="featuredRank"
              label="Featured rank (optional)"
              defaultValue={initial?.featuredRank ?? ""}
              error={problem("featuredRank")}
              hint="Lower numbers appear first."
            />
          </div>
        </fieldset>
        <fieldset
          disabled={saving}
          className="min-w-0 space-y-4 rounded-card border border-interactive bg-surface p-4 sm:p-5"
        >
          <legend className="px-1 text-lg font-semibold">Specifications</legend>
          {specs.map((spec, index) => (
            <div key={spec.key} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <TextField
                label={`Specification ${index + 1} name`}
                value={spec.name}
                maxLength={80}
                onChange={(event) =>
                  setSpecs(
                    specs.map((row) =>
                      row.key === spec.key ? { ...row, name: event.target.value } : row,
                    ),
                  )
                }
              />
              <TextField
                label={`Specification ${index + 1} value`}
                value={spec.value}
                maxLength={300}
                onChange={(event) =>
                  setSpecs(
                    specs.map((row) =>
                      row.key === spec.key ? { ...row, value: event.target.value } : row,
                    ),
                  )
                }
              />
              <Button
                variant="secondary"
                aria-label={`Remove specification ${index + 1}`}
                onClick={() => {
                  setSpecs(specs.filter((row) => row.key !== spec.key));
                  changed();
                }}
              >
                Remove
              </Button>
            </div>
          ))}
          {problem("specifications") && (
            <p role="alert" className="text-sm text-error">
              {problem("specifications")}
            </p>
          )}
          <Button
            variant="secondary"
            disabled={specs.length >= 30}
            onClick={() => {
              const key = nextSpec.current++;
              setSpecs([...specs, { key, name: "", value: "" }]);
              changed();
            }}
          >
            Add specification
          </Button>
        </fieldset>
      </div>
      <div className="min-w-0 space-y-4">
        <ProductImages
          images={images}
          update={(next) => {
            setImages(next);
            changed();
          }}
          csrfToken={csrfToken}
          busy={saving || uploading}
          onBusy={setUploading}
          fieldError={problem("images")}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" pending={saving} disabled={uploading}>
            Save product
          </Button>
          <Link href="/admin/products" className={adminLink}>
            Cancel
          </Link>
        </div>
        <p role="status" className="text-sm text-success">
          {success}
        </p>
        {(failure !== undefined || Object.keys(invalid).length > 0) && (
          <p role="alert" className="text-sm text-error">
            {failure !== undefined
              ? actionMessage(failure)
              : "Check the product fields before saving."}
          </p>
        )}
      </div>
    </form>
  );
}
