import type { RequestHandler } from "express";
import type { z } from "zod";
import { HttpError, type FieldErrors } from "../errors/http-error.js";

type RequestPart = "body" | "params" | "query";

export function validateRequest<TSchema extends z.ZodType>(
  part: RequestPart,
  schema: TSchema,
): RequestHandler {
  return (request, response, next) => {
    const parsed = schema.safeParse(request[part]);

    if (!parsed.success) {
      const fieldErrors = parsed.error.issues.reduce<FieldErrors>((errors, issue) => {
        const field = issue.path.length > 0 ? issue.path.join(".") : "_form";
        (errors[field] ??= []).push(issue.message);
        return errors;
      }, {});

      next(new HttpError(422, "VALIDATION_ERROR", "Check the highlighted fields.", fieldErrors));
      return;
    }

    response.locals.validated ??= {};
    response.locals.validated[part] = parsed.data;
    next();
  };
}
