import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import mongoose from "mongoose";
import { adminSessionCookies, type AdminSessionView } from "@sevenco/shared";
import { env } from "../config/env.js";
import { HttpError } from "../errors/http-error.js";
import { AdminSession, AdminUser } from "../models/admin.js";

const tokenFormat = /^[A-Za-z0-9_-]{43}$/;
const frontend = new URL(env.CLIENT_ORIGIN);
const secureCookie = frontend.protocol === "https:";
const cookieName = adminSessionCookies[secureCookie ? 0 : 1];
const cookieOptions = {
  secure: secureCookie,
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
};

export function readyForAuth() {
  const localHttp =
    env.NODE_ENV !== "production" &&
    frontend.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(frontend.hostname);
  if (
    !env.ADMIN_SESSION_SECRET ||
    mongoose.connection.readyState !== 1 ||
    (!secureCookie && !localHttp)
  ) {
    throw new HttpError(503, "ADMIN_AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable.");
  }
}

export function sessionDigest(context: "session" | "csrf" | "login", value: string) {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret)
    throw new HttpError(503, "ADMIN_AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable.");
  return createHmac("sha256", secret).update(`${context}:`).update(value).digest("base64url");
}

function getToken(request: Request) {
  const matches = (request.headers.cookie ?? "")
    .split(";")
    .map((field) => field.trim())
    .filter((field) => field.startsWith(`${cookieName}=`));
  const token = matches.length === 1 ? matches[0]?.slice(cookieName.length + 1) : undefined;
  return token && tokenFormat.test(token) ? token : undefined;
}

export function checkAdminOrigin(request: Request) {
  const origin = request.get("Origin");
  if (origin !== frontend.origin || request.get("Sec-Fetch-Site") === "cross-site") {
    throw new HttpError(403, "ADMIN_ORIGIN_REJECTED", "This request was blocked.");
  }
}

export function clearAdminCookie(response: Response) {
  response.clearCookie(cookieName, cookieOptions);
}

type Identity = { _id: mongoose.Types.ObjectId; email: string; displayName: string };

function view(admin: Identity, token: string, expires: number): AdminSessionView {
  return {
    admin: { id: admin._id.toHexString(), email: admin.email, displayName: admin.displayName },
    csrfToken: sessionDigest("csrf", token),
    expiresAt: new Date(expires).toISOString(),
    expiresInMs: Math.max(0, expires - Date.now()),
  };
}

export async function beginAdminSession(request: Request, response: Response, admin: Identity) {
  const previous = getToken(request);
  if (previous) await AdminSession.deleteOne({ tokenHash: sessionDigest("session", previous) });
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = now + env.ADMIN_SESSION_HOURS * 3600000;
  const idleExpiresAt = Math.min(expiresAt, now + env.ADMIN_IDLE_MINUTES * 60000);
  await AdminSession.create({
    tokenHash: sessionDigest("session", token),
    adminId: admin._id,
    expiresAt,
    idleExpiresAt,
  });
  response.cookie(cookieName, token, { ...cookieOptions, maxAge: expiresAt - now });
  return view(admin, token, idleExpiresAt);
}

export const requireAdmin: RequestHandler = async (request, response, next) => {
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (mutation) checkAdminOrigin(request);
  const token = getToken(request);
  const denied = () => new HttpError(401, "ADMIN_SIGN_IN_REQUIRED", "Sign in to continue.");
  if (!token) throw denied();
  readyForAuth();
  const tokenHash = sessionDigest("session", token);
  const now = new Date();
  const active = { tokenHash, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } };
  const session = await AdminSession.findOne(active).lean().maxTimeMS(5000);
  const admin =
    session &&
    (await AdminUser.findOne({ _id: session.adminId, active: true, role: "admin" })
      .select("email displayName")
      .lean()
      .maxTimeMS(5000));
  if (!admin || !session) {
    clearAdminCookie(response);
    throw denied();
  }
  const expected = sessionDigest("csrf", token);
  const supplied = request.get("X-CSRF-Token");
  if (
    mutation &&
    (!supplied ||
      !tokenFormat.test(supplied) ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied)))
  ) {
    throw new HttpError(403, "ADMIN_CSRF_REJECTED", "This request was blocked.");
  }
  const idleExpiresAt = Math.min(
    session.expiresAt.getTime(),
    now.getTime() + env.ADMIN_IDLE_MINUTES * 60000,
  );
  const renewed = await AdminSession.findOneAndUpdate(
    active,
    { $max: { idleExpiresAt } },
    { returnDocument: "after" },
  )
    .select("idleExpiresAt")
    .lean()
    .maxTimeMS(5000);
  if (!renewed) {
    clearAdminCookie(response);
    throw denied();
  }
  response.locals.adminSession = view(admin, token, renewed.idleExpiresAt.getTime());
  response.locals.adminSessionTokenHash = tokenHash;
  next();
};
