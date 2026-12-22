import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { DeliveryInitializeSchema, DeliveryUpdateSchema } from "@sevenco/shared";
import { HttpError, type FieldErrors } from "../errors/http-error.js";
import { DeliveryPolicy, DeliveryPolicyChange } from "../models/delivery-policy.js";

export const deliveryRouter = Router();
export const adminDeliveryRouter = Router();
const unavailable = () =>
  new HttpError(
    503,
    "DELIVERY_PRICING_UNAVAILABLE",
    "Delivery pricing is temporarily unavailable.",
  );
const conflict = () =>
  new HttpError(409, "DELIVERY_POLICY_CONFLICT", "Delivery pricing changed. Reload and try again.");

function validate<S extends typeof DeliveryUpdateSchema | typeof DeliveryInitializeSchema>(
  schema: S,
  value: unknown,
) {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const fields: FieldErrors = {};
  for (const issue of parsed.error.issues)
    (fields[issue.path.join(".") || "_form"] ??= []).push(issue.message);
  throw new HttpError(422, "INVALID_DELIVERY_POLICY", "Check the delivery fee details.", fields);
}
function view(policy: {
  deliveryFeePaisa: number;
  currency: string;
  supportedCountry: string;
  taxInclusive: boolean;
  revision: number;
  updatedAt: Date;
  updatedBy: string;
}) {
  return {
    deliveryFeePaisa: policy.deliveryFeePaisa,
    currency: policy.currency,
    supportedCountry: policy.supportedCountry,
    taxInclusive: policy.taxInclusive,
    revision: policy.revision,
    updatedAt: policy.updatedAt,
    updatedBy: policy.updatedBy,
  };
}
export async function currentDeliveryPolicy(session?: mongoose.ClientSession) {
  if (mongoose.connection.readyState !== 1) throw unavailable();
  const policy = await DeliveryPolicy.findById("default")
    .session(session ?? null)
    .lean()
    .maxTimeMS(5000)
    .catch(() => {
      throw unavailable();
    });
  if (
    !policy ||
    !Number.isSafeInteger(policy.deliveryFeePaisa) ||
    policy.deliveryFeePaisa < 0 ||
    !Number.isSafeInteger(policy.revision) ||
    policy.revision < 1 ||
    policy.currency !== "PKR" ||
    policy.supportedCountry !== "Pakistan" ||
    policy.taxInclusive !== true
  )
    throw unavailable();
  return policy;
}
deliveryRouter.get("/delivery-pricing", async (_request, response) => {
  response.set("Cache-Control", "no-store");
  const policy = await currentDeliveryPolicy();
  response.json({
    data: {
      currency: policy.currency,
      deliveryFeePaisa: policy.deliveryFeePaisa,
      supportedCountry: policy.supportedCountry,
      taxInclusive: policy.taxInclusive,
      revision: policy.revision,
    },
  });
});
adminDeliveryRouter.get("/delivery-policy", async (_request, response) => {
  const policy = await DeliveryPolicy.findById("default").lean().maxTimeMS(5000);
  response.json({ data: policy ? view(policy) : null });
});

async function mutate(
  kind: "initialize" | "update",
  body: unknown,
  actor: { id: string; displayName: string },
) {
  const input =
    kind === "initialize"
      ? validate(DeliveryInitializeSchema, body)
      : validate(DeliveryUpdateSchema, body);
  const hash = createHash("sha256")
    .update(JSON.stringify({ kind, input, actorId: actor.id }))
    .digest("hex");
  await Promise.all([DeliveryPolicy.init(), DeliveryPolicyChange.init()]);
  const prior = await DeliveryPolicyChange.findOne({ mutationId: input.mutationId })
    .select("+requestHash")
    .lean();
  if (prior) {
    if (prior.requestHash !== hash) throw conflict();
    return {
      deliveryFeePaisa: prior.resultingFeePaisa,
      currency: "PKR",
      supportedCountry: "Pakistan",
      taxInclusive: true,
      revision: prior.revision,
      updatedAt: prior.at,
      updatedBy: prior.actorName,
    };
  }
  try {
    await mongoose.connection.transaction(async (session) => {
      const now = new Date();
      const old = await DeliveryPolicy.findById("default").session(session).lean();
      if (kind === "initialize") {
        if (old) throw conflict();
        await DeliveryPolicy.create(
          [
            {
              _id: "default",
              deliveryFeePaisa: 25000,
              currency: "PKR",
              supportedCountry: "Pakistan",
              taxInclusive: true,
              revision: 1,
              updatedAt: now,
              updatedBy: actor.displayName,
            },
          ],
          { session },
        );
      } else {
        const update = input as unknown as { expectedRevision: number; deliveryFeePaisa: number };
        if (!old || old.revision !== update.expectedRevision) throw conflict();
        const changed = await DeliveryPolicy.updateOne(
          { _id: "default", revision: update.expectedRevision },
          {
            $set: {
              deliveryFeePaisa: update.deliveryFeePaisa,
              updatedAt: now,
              updatedBy: actor.displayName,
            },
            $inc: { revision: 1 },
          },
          { session, runValidators: true },
        );
        if (changed.modifiedCount !== 1) throw conflict();
      }
      await DeliveryPolicyChange.create(
        [
          {
            mutationId: input.mutationId,
            requestHash: hash,
            actorId: actor.id,
            actorName: actor.displayName,
            reason: input.reason,
            previousFeePaisa: old?.deliveryFeePaisa,
            resultingFeePaisa:
              kind === "initialize"
                ? 25000
                : (input as unknown as { deliveryFeePaisa: number }).deliveryFeePaisa,
            revision: kind === "initialize" ? 1 : (old?.revision ?? 0) + 1,
            at: now,
            kind,
          },
        ],
        { session },
      );
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      (error.code === 11000 || error.hasErrorLabel("TransientTransactionError"))
    ) {
      const existing = await DeliveryPolicyChange.findOne({ mutationId: input.mutationId })
        .select("+requestHash")
        .lean();
      if (existing?.requestHash === hash)
        return {
          deliveryFeePaisa: existing.resultingFeePaisa,
          currency: "PKR",
          supportedCountry: "Pakistan",
          taxInclusive: true,
          revision: existing.revision,
          updatedAt: existing.at,
          updatedBy: existing.actorName,
        };
      throw conflict();
    }
    throw unavailable();
  }
  return currentDeliveryPolicy();
}
adminDeliveryRouter.post("/delivery-policy/initialize", async (request, response) => {
  const policy = await mutate("initialize", request.body, response.locals.adminSession.admin);
  response.json({ data: view(policy) });
});
adminDeliveryRouter.patch("/delivery-policy", async (request, response) => {
  const policy = await mutate("update", request.body, response.locals.adminSession.admin);
  response.json({ data: view(policy) });
});
