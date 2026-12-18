import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";

async function startServer(): Promise<void> {
  if (env.MONGODB_URI) {
    await mongoose.connect(env.MONGODB_URI);
    logger.info("MongoDB connected");
  } else {
    logger.warn("MONGODB_URI is not configured; readiness will remain unavailable");
  }

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "Sevenco Store API listening");
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    logger.info({ signal }, "Shutting down API");
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

startServer().catch((error: unknown) => {
  logger.fatal({ err: error }, "Failed to start Sevenco Store API");
  process.exitCode = 1;
});
