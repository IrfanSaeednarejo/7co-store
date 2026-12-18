import type { ErrorRequestHandler, RequestHandler } from "express";
import { logger } from "../lib/logger.js";
import { HttpError } from "../errors/http-error.js";

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new HttpError(404, "NOT_FOUND", "The requested resource was not found."));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const requestId = request.id;
  const parserError = error as { type?: string };

  if (parserError?.type === "entity.parse.failed") {
    response.status(400).json({
      error: { code: "INVALID_JSON", message: "The request body must be valid JSON.", requestId },
    });
    return;
  }

  if (parserError?.type === "entity.too.large") {
    response.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "The request body is too large.", requestId },
    });
    return;
  }

  if (error instanceof HttpError) {
    logger.warn({ requestId, code: error.code, statusCode: error.statusCode }, error.message);
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        requestId,
      },
    });
    return;
  }

  logger.error({ err: error, requestId }, "Unhandled request error");
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
      requestId,
    },
  });
};
