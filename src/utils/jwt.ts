import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from "../types/auth.types.js";
import { UnauthorizedError } from "./app-error.js";

const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
};

export function parseDurationToMs(duration: string): number {
  const match = /^(\d+)(ms|s|m|h|d|w)$/i.exec(duration.trim());
  if (!match) {
    throw new Error(`Unsupported duration format: ${duration}`);
  }

  const amount = Number(match[1]);
  const unitKey = (match[2] ?? "ms").toLowerCase();
  const multiplier = UNIT_MS[unitKey];

  if (!multiplier || Number.isNaN(amount)) {
    throw new Error(`Unsupported duration unit in: ${duration}`);
  }

  return amount * multiplier;
}

type JwtExpiresIn = Exclude<SignOptions["expiresIn"], undefined>;

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as JwtExpiresIn,
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof decoded === "string" || !decoded.sub) {
      throw new UnauthorizedError("Invalid access token payload");
    }

    return {
      sub: decoded.sub,
      role: decoded["role"] as AccessTokenPayload["role"],
      scopes: Array.isArray(decoded["scopes"])
        ? (decoded["scopes"] as AccessTokenPayload["scopes"])
        : [],
      jti: String(decoded["jti"] ?? ""),
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired access token");
  }
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as JwtExpiresIn,
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (
      typeof decoded === "string" ||
      !decoded.sub ||
      decoded["type"] !== "refresh" ||
      !decoded["familyId"]
    ) {
      throw new UnauthorizedError("Invalid refresh token payload");
    }

    return {
      sub: decoded.sub,
      familyId: String(decoded["familyId"]),
      jti: String(decoded["jti"] ?? ""),
      type: "refresh",
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired refresh token");
  }
}
