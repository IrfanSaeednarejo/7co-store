import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { logger } from "./lib/logger.js";
import { healthRouter } from "./routes/health.routes.js";
import { catalogRouter } from "./routes/catalog.routes.js";
import { orderRouter } from "./routes/order.routes.js";
import { adminAuthRouter } from "./routes/admin-auth.routes.js";
import { adminOrdersRouter } from "./routes/admin-orders.routes.js";
import { adminCatalogRouter } from "./routes/admin-catalog.routes.js";
import { adminUploadsRouter } from "./routes/admin-uploads.routes.js";
import { adminInventoryRouter } from "./routes/admin-inventory.routes.js";
import { adminShipmentsRouter } from "./routes/admin-shipments.routes.js";
import { adminReportingRouter } from "./routes/admin-reporting.routes.js";
import { deliveryRouter, adminDeliveryRouter } from "./routes/delivery.routes.js";
import { requireAdmin } from "./auth/session.js";

const app = express();

app.disable("x-powered-by");
app.use("/api/v1/admin", (_request, response, next) => {
  response.set("Cache-Control", "private, no-store");
  next();
});
app.use(
  pinoHttp({
    logger,
    serializers: {
      req: (request) => ({ id: request.id, method: request.method }),
      res: (response) => ({ statusCode: response.statusCode }),
    },
    genReqId: (_request, response) => {
      const requestId = randomUUID();
      response.setHeader("x-request-id", requestId);
      return requestId;
    },
  }),
);
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Request-Id"],
  }),
);
app.use(express.json({ limit: "1mb" }));

app.use(
  "/api/v1",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.NODE_ENV === "test" ? 1000 : 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please try again shortly.",
          requestId: request.id,
        },
      });
    },
  }),
);

app.use("/api/v1/health", healthRouter);
app.use("/api/v1", catalogRouter);
app.use("/api/v1", orderRouter);
app.use("/api/v1", deliveryRouter);
app.use("/api/v1/admin/auth", adminAuthRouter);
app.use("/api/v1/admin", requireAdmin);
app.use("/api/v1/admin", adminOrdersRouter);
app.use("/api/v1/admin", adminShipmentsRouter);
app.use("/api/v1/admin", adminReportingRouter);
app.use("/api/v1/admin", adminInventoryRouter);
app.use("/api/v1/admin", adminDeliveryRouter);
app.use("/api/v1/admin", adminCatalogRouter);
app.use("/api/v1/admin", adminUploadsRouter);
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
