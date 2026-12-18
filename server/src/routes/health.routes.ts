import { Router } from "express";
import mongoose from "mongoose";
import { HealthDataSchema } from "@sevenco/shared";
import { env } from "../config/env.js";

const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  response.status(200).json({ data: HealthDataSchema.parse({ status: "ok", service: "sevenco-store-api" }) });
});

healthRouter.get("/ready", (request, response) => {
  const databaseReady = Boolean(env.MONGODB_URI) && mongoose.connection.readyState === 1;

  if (!databaseReady) {
    response.status(503).json({
      error: {
        code: "NOT_READY",
        message: "Required service dependencies are not ready.",
        requestId: request.id,
      },
    });
    return;
  }

  response.status(200).json({ data: { status: "ready" } });
});

export { healthRouter };
