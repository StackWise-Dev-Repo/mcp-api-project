import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError, NotFoundError } from "../utils/app-error.js";

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join(".") || "root",
      message: issue.message,
      code: issue.code,
    }));

    const body: ErrorResponseBody = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details,
      },
    };

    res.status(400).json(body);
    return;
  }

  if (
    err instanceof SyntaxError &&
    "type" in err &&
    (err as { type?: string }).type === "entity.parse.failed"
  ) {
    const body: ErrorResponseBody = {
      error: {
        code: "INVALID_JSON",
        message: "Malformed JSON request body",
      },
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof AppError) {
    const body: ErrorResponseBody = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  const message =
    !env.isProduction && err instanceof Error
      ? err.message
      : "Internal server error";

  if (!env.isProduction) {
    console.error("[UnhandledError]", err);
  }

  const body: ErrorResponseBody = {
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message,
    },
  };
  res.status(500).json(body);
}
