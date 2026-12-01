import type { NextFunction, Request, Response } from "express";
import { userRepository } from "../repositories/user.repository.js";
import { UnauthorizedError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/jwt.js";

const PROTECTED_MCP_TOOLS = new Set([
  "create_product",
  "update_product",
  "delete_product",
  "whoami",
]);

function extractJsonRpcToolCallName(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const record = body as {
    method?: unknown;
    params?: { name?: unknown } | undefined;
  };

  if (
    record.method === "tools/call" &&
    record.params &&
    typeof record.params.name === "string"
  ) {
    return record.params.name;
  }

  return null;
}

function getCalledToolNames(body: unknown): string[] {
  if (Array.isArray(body)) {
    return body
      .map(extractJsonRpcToolCallName)
      .filter((name): name is string => name !== null);
  }
  const single = extractJsonRpcToolCallName(body);
  return single ? [single] : [];
}

/**
 * Authenticates Bearer tokens on /mcp requests, verifies the user exists in
 * UserRepository, and enforces authentication before any modification tool call.
 */
export async function mcpAuthMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const calledTools = getCalledToolNames(req.body);
    const requiresAuth = calledTools.some((name) =>
      PROTECTED_MCP_TOOLS.has(name),
    );

    if (!authHeader) {
      if (requiresAuth) {
        throw new UnauthorizedError(
          "Authentication required before calling MCP modification tools",
        );
      }
      next();
      return;
    }

    if (!authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing or malformed Authorization header");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Access token is required");
    }

    const payload = verifyAccessToken(token);
    const user = await userRepository.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedError("Authenticated user no longer exists");
    }

    req.user = payload;
    req.auth = {
      token,
      clientId: user.id,
      scopes: [...user.scopes],
      extra: {
        user: userRepository.toPublicUser(user),
        role: user.role,
      },
    };

    next();
  } catch (error) {
    next(error);
  }
}
