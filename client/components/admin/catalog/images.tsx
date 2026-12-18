"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  adminImageBytes,
  adminImageLimit,
  adminImageTypes,
  UploadAssetResponseSchema,
  UploadRequestSchema,
  UploadSignatureResponseSchema,
  type AdminMedia,
} from "@sevenco/shared";
import type { z } from "zod";
import { Button } from "../../ui/primitives";
import { TextField } from "../../ui/text-field";
import { Dialog } from "../../ui/dialog";
import { actionMessage, catalogAction } from "./actions";

type Signature = z.infer<typeof UploadSignatureResponseSchema>["data"];
export type ProductImage = AdminMedia & { alt: string };

function uploadPhoto(file: File, ticket: Signature, progress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const data = new FormData();
    data.set("file", file);
    data.set("api_key", ticket.apiKey);
    data.set("signature", ticket.signature);
    data.set("timestamp", String(ticket.timestamp));
    data.set("public_id", ticket.publicId);
    data.set("allowed_formats", ticket.allowedFormats);
    data.set("overwrite", "false");
    data.set("type", "upload");
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${ticket.cloudName}/image/upload`);
    request.timeout = 60000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.floor((100 * event.loaded) / event.total));
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error("Upload rejected."));
    request.onerror = request.ontimeout = () => reject(new Error("Upload interrupted."));
    request.send(data);
  });
}

export function ProductImages({
  images,
  update,
  csrfToken,
  busy,
  onBusy,
  fieldError,
}: {
  images: ProductImage[];
  update: (images: ProductImage[]) => void;
  csrfToken: string;
  busy: boolean;
  onBusy: (value: boolean) => void;
  fieldError?: string;
}) {
  const running = useRef(false);
  const [ticket, setTicket] = useState<Signature>();
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function verify(signed: Signature) {
    setStatus("Verifying image…");
    const asset = await catalogAction(
      "uploads/verify",
      csrfToken,
      "POST",
      { publicId: signed.publicId, expiresAt: signed.expiresAt, proof: signed.proof },
      UploadAssetResponseSchema,
    );
    if (!asset) throw new Error("Image metadata unavailable.");
    update([...images, { ...asset.data, alt: "" }]);
    setTicket(undefined);
    setStatus("Image added. Describe it before publishing.");
  }

  async function withUpload(run: () => Promise<void>) {
    if (running.current || images.length >= adminImageLimit || busy) return;
    running.current = true;
    onBusy(true);
    setError("");
    try {
      await run();
    } catch (failure) {
      setStatus("");
      setError(actionMessage(failure));
    } finally {
      running.current = false;
      onBusy(false);
      setProgress(null);
    }
  }
  async function start(file: File) {
    if (file.size > adminImageBytes) {
      setError("Choose an image up to 8 MB.");
      return;
    }
    const request = UploadRequestSchema.safeParse({
      filename: file.name,
      contentType: file.type,
      bytes: file.size,
    });
    if (!request.success) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    await withUpload(async () => {
      setTicket(undefined);
      setStatus("Preparing upload…");
      const signature = await catalogAction(
        "uploads/signature",
        csrfToken,
        "POST",
        request.data,
        UploadSignatureResponseSchema,
      );
      if (!signature) throw new Error("Upload approval unavailable.");
      setTicket(signature.data);
      setStatus("Uploading image…");
      try {
        await uploadPhoto(file, signature.data, setProgress);
      } catch {
        setStatus("");
        setError(
          "Cloudinary didn’t confirm the upload. Retry verification or choose the image again.",
        );
        return;
      }
      await verify(signature.data);
    });
  }
  function move(index: number, direction: number) {
    const next = [...images];
    const target = index + direction;
    const moved = next[index];
    const replaced = next[target];
    if (!moved || !replaced) return;
    next[index] = replaced;
    next[target] = moved;
    update(next);
    setStatus(`Image moved to position ${target + 1}.`);
  }

  return (
    <section
      className="rounded-card border border-interactive bg-surface p-4 sm:p-5"
      aria-labelledby="images-heading"
    >
      <h2 id="images-heading" className="mb-3 text-lg font-semibold">
        Product images
      </h2>
      <p className="mb-3 text-sm text-secondary">
        The first image appears in the catalog. Add up to eight JPEG, PNG or WebP images, 8 MB each.
      </p>
      <label className="block space-y-2 text-sm font-medium">
        <span>Upload an image</span>
        <input
          type="file"
          accept={adminImageTypes.join(",")}
          disabled={busy || images.length >= adminImageLimit}
          className="block w-full min-w-0 text-sm file:mr-2 file:min-h-11 file:rounded-control file:border file:border-muted file:bg-raised file:px-3 file:text-primary disabled:opacity-50"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void start(file);
          }}
        />
      </label>
      <p role="status" className="mt-3 text-sm text-secondary empty:mt-0">
        {status}
      </p>
      {progress !== null && (
        <progress
          max={100}
          value={progress}
          aria-label="Image upload progress"
          className="mt-2 w-full"
        />
      )}
      {(error || fieldError) && (
        <p role="alert" className="mt-2 text-sm text-error">
          {error || fieldError}
        </p>
      )}
      {ticket && error && (
        <Button
          variant="secondary"
          className="mt-2"
          disabled={busy}
          onClick={() => void withUpload(() => verify(ticket))}
        >
          Retry verification
        </Button>
      )}
      {images.length > 0 && (
        <ol className="mt-4 space-y-4">
          {images.map((image, index) => (
            <li key={image.publicId} className="space-y-3 border-t border-interactive pt-4">
              <div className="flex items-center gap-3">
                <Image
                  src={image.secureUrl}
                  alt={image.alt}
                  width={64}
                  height={64}
                  sizes="64px"
                  className="size-16 rounded-control object-cover"
                />
                <span className="text-sm font-medium">
                  {index === 0 ? "Primary image" : `Image ${index + 1}`}
                </span>
              </div>
              <TextField
                label={`Alt text for image ${index + 1}`}
                value={image.alt}
                maxLength={160}
                disabled={busy}
                onChange={(event) =>
                  update(
                    images.map((entry) =>
                      entry.publicId === image.publicId
                        ? { ...entry, alt: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={busy || index === 0}
                  onClick={() => move(index, -1)}
                >
                  Move up
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy || index === images.length - 1}
                  onClick={() => move(index, 1)}
                >
                  Move down
                </Button>
                {!busy && (
                  <Dialog trigger="Remove" title={`Remove image ${index + 1}?`}>
                    <p className="mb-3 text-sm text-secondary">
                      The image will be detached when you save the product.
                    </p>
                    <Button
                      onClick={(event) => {
                        event.currentTarget.closest("dialog")?.close();
                        update(images.filter((entry) => entry.publicId !== image.publicId));
                        setStatus("Image removed from the product draft.");
                      }}
                    >
                      Remove image
                    </Button>
                  </Dialog>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
