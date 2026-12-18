import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { AdminLoginSchema } from "@sevenco/shared";
import { HttpError } from "../errors/http-error.js";
import { AdminLoginAttempt, AdminSession, AdminUser } from "../models/admin.js";
import { verifyPassword } from "../auth/password.js";
import {
  beginAdminSession,
  checkAdminOrigin,
  clearAdminCookie,
  readyForAuth,
  requireAdmin,
  sessionDigest,
} from "../auth/session.js";

export const adminAuthRouter = Router();

const windowMs = 15 * 60 * 1000;
const limited = () =>
  new HttpError(429, "ADMIN_LOGIN_LIMIT", "Too many sign-in attempts. Try again later.");
const loginLimit = rateLimit({
  windowMs,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) => next(limited()),
});

let passwordChecks = 0;

async function recordAttempt(email: string) {
  const bucket = Math.floor(Date.now() / windowMs);
  const _id = sessionDigest("login", `${bucket}:${email}`);
  const increment = {
    $inc: { attempts: 1 },
    $setOnInsert: { expiresAt: new Date((bucket + 1) * windowMs) },
  };
  const filter = { _id };
  let counter;
  try {
    counter = await AdminLoginAttempt.findOneAndUpdate(filter, increment, {
      upsert: true,
      returnDocument: "after",
    })
      .lean()
      .maxTimeMS(5000);
  } catch (error) {
    if (!(error instanceof mongoose.mongo.MongoServerError && error.code === 11000)) throw error;
    counter = await AdminLoginAttempt.findOneAndUpdate(filter, increment, {
      returnDocument: "after",
    })
      .lean()
      .maxTimeMS(5000);
  }
  if (!counter || counter.attempts > 8) throw limited();
}

adminAuthRouter.post("/login", loginLimit, async (request, response) => {
  checkAdminOrigin(request);
  if (!request.is("application/json"))
    throw new HttpError(415, "ADMIN_INVALID_REQUEST", "Use the staff sign-in form.");
  const input = AdminLoginSchema.safeParse(request.body);
  if (!input.success)
    throw new HttpError(422, "ADMIN_INVALID_INPUT", "Enter a valid email address and password.");
  readyForAuth();
  await recordAttempt(input.data.email);
  if (passwordChecks >= 4) throw limited();

  const admin = await AdminUser.findOne({ email: input.data.email, active: true, role: "admin" })
    .select("email displayName +passwordHash")
    .lean()
    .maxTimeMS(5000);
  if (passwordChecks >= 4) throw limited();
  let verified: boolean;
  passwordChecks++;
  try {
    verified = await verifyPassword(input.data.password, admin?.passwordHash);
  } finally {
    passwordChecks--;
  }
  if (!admin || !verified)
    throw new HttpError(401, "ADMIN_INVALID_CREDENTIALS", "Email or password is incorrect.");
  const session = await beginAdminSession(request, response, admin);
  response.json({ data: session });
});

adminAuthRouter.get("/session", requireAdmin, (_request, response) => {
  response.json({ data: response.locals.adminSession });
});

adminAuthRouter.post("/logout", requireAdmin, async (_request, response) => {
  await AdminSession.deleteOne({ tokenHash: response.locals.adminSessionTokenHash });
  clearAdminCookie(response);
  response.status(204).end();
});
