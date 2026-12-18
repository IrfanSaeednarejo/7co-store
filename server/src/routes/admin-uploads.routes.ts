import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { z } from "zod";
import {
  adminImageBytes,
  adminImageFormats,
  UploadRequestSchema,
  UploadVerificationSchema,
} from "@sevenco/shared";
import { env } from "../config/env.js";
import { HttpError } from "../errors/http-error.js";
import { CatalogAsset } from "../models/catalog-asset.js";
import { catalogErrors, validateCatalog } from "./admin-catalog-helpers.js";

export const adminUploadsRouter = Router();
const uploadWindow = 15 * 60 * 1000;
const uploadLimit = rateLimit({
  windowMs: uploadWindow,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (_request, response) => response.locals.adminSession.admin.id,
  handler: (_request, _response, next) =>
    next(new HttpError(429, "UPLOAD_RATE_LIMIT", "Too many upload requests. Try again later.")),
});

function cloudinary() {
  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: secret,
  } = env;
  if (!cloudName || !/^[A-Za-z0-9_-]+$/.test(cloudName) || !apiKey || !secret) {
    throw new HttpError(
      503,
      "CLOUDINARY_UNAVAILABLE",
      "Image uploads need a configured Cloudinary account.",
    );
  }
  return { cloudName, apiKey, secret };
}
function proofFor(secret: string, actor: string, publicId: string, expiresAt: number) {
  return createHmac("sha256", secret)
    .update(`sevenco-admin-upload:${actor}:${publicId}:${expiresAt}`)
    .digest("base64url");
}

adminUploadsRouter.post("/uploads/signature", uploadLimit, (request, response) => {
  validateCatalog(UploadRequestSchema, request.body);
  const { cloudName, apiKey, secret } = cloudinary();
  const actor: string = response.locals.adminSession.admin.id;
  const timestamp = Math.floor(Date.now() / 1000);
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const publicId = `sevenco/catalog/${randomUUID()}`;
  const allowedFormats = adminImageFormats.join(",");
  const fields = `allowed_formats=${allowedFormats}&overwrite=false&public_id=${publicId}&timestamp=${timestamp}&type=upload`;
  const signature = createHash("sha256")
    .update(fields + secret)
    .digest("hex");
  response.json({
    data: {
      cloudName,
      apiKey,
      signature,
      timestamp,
      allowedFormats,
      publicId,
      expiresAt,
      proof: proofFor(secret, actor, publicId, expiresAt),
    },
  });
});

const cloudResource = z.object({
  public_id: z.string(),
  resource_type: z.literal("image"),
  type: z.literal("upload"),
  format: z.enum(adminImageFormats),
  version: z.number().int().positive(),
  width: z.number().int().positive().max(6000),
  height: z.number().int().positive().max(6000),
  bytes: z.number().int().positive().max(adminImageBytes),
});

adminUploadsRouter.post("/uploads/verify", async (request, response) => {
  const { publicId, expiresAt, proof } = validateCatalog(UploadVerificationSchema, request.body);
  const { cloudName, apiKey, secret } = cloudinary();
  const actor: string = response.locals.adminSession.admin.id;
  if (
    expiresAt <= Date.now() ||
    !timingSafeEqual(Buffer.from(proof), Buffer.from(proofFor(secret, actor, publicId, expiresAt)))
  ) {
    throw new HttpError(
      403,
      "UPLOAD_PROOF_REJECTED",
      "The upload approval expired or is invalid. Start a new upload.",
    );
  }
  const saved = await CatalogAsset.findOne({ publicId }).lean().maxTimeMS(5000);
  if (saved) {
    response.json({
      data: { publicId, secureUrl: saved.secureUrl, width: saved.width, height: saved.height },
    });
    return;
  }
  const resource = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload/${encodeURIComponent(publicId)}`,
    {
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${secret}`).toString("base64")}` },
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    },
  ).catch(() => {
    throw new HttpError(
      503,
      "CLOUDINARY_VERIFICATION_FAILED",
      "Couldn’t reach Cloudinary. Retry verification.",
    );
  });
  if (resource.status === 404)
    throw new HttpError(
      409,
      "UPLOAD_NOT_VISIBLE",
      "Cloudinary hasn’t confirmed this upload yet. Retry verification.",
    );
  if (!resource.ok)
    throw new HttpError(
      503,
      "CLOUDINARY_VERIFICATION_FAILED",
      "Couldn’t verify the image with Cloudinary. Try again.",
    );
  const info = cloudResource.safeParse(await resource.json());
  if (!info.success || info.data.public_id !== publicId) {
    throw new HttpError(
      422,
      "UPLOAD_ASSET_REJECTED",
      "Use a JPEG, PNG or WebP up to 8 MB and 6,000 pixels on each side.",
    );
  }
  const { width, height, version, format, bytes } = info.data;
  const secureUrl = `https://res.cloudinary.com/${cloudName}/image/upload/v${version}/${publicId}.${format}`;
  await CatalogAsset.updateOne(
    { publicId },
    { $setOnInsert: { publicId, secureUrl, width, height, format, bytes } },
    { upsert: true, runValidators: true },
  ).maxTimeMS(5000);
  response.json({ data: { publicId, secureUrl, width, height } });
});
adminUploadsRouter.use(catalogErrors);
