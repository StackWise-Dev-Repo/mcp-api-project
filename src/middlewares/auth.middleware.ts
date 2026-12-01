import type { NextFunction, Request, Response } from "express";
import type { AuthScope, UserRole } from "../types/auth.types.js";
import { ForbiddenError, UnauthorizedError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/jwt.js";

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new UnauthorizedError("Missing or malformed Authorization header"));
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    next(new UnauthorizedError("Access token is required"));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError("Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ForbiddenError(
          `Insufficient role. Required one of: ${allowedRoles.join(", ")}`,
        ),
      );
      return;
    }

    next();
  };
}

export function requireScope(...requiredScopes: AuthScope[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError("Authentication required"));
      return;
    }

    const userScopes = new Set(req.user.scopes);
    const missing = requiredScopes.filter((scope) => !userScopes.has(scope));

    if (missing.length > 0) {
      next(
        new ForbiddenError(
          `Insufficient scope. Missing: ${missing.join(", ")}`,
        ),
      );
      return;
    }

    next();
  };
}
