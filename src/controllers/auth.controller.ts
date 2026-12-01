import type { CookieOptions, Request, Response } from "express";
import { env } from "../config/env.js";
import { authService } from "../services/auth.service.js";
import { UnauthorizedError } from "../utils/app-error.js";
import { parseDurationToMs } from "../utils/jwt.js";
import type { LoginInput } from "../validators/auth.validator.js";

const REFRESH_COOKIE_NAME = "refreshToken";

function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "strict",
    path: "/api/auth",
    maxAge: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
  };
}

function getClearCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "strict",
    path: "/api/auth",
  };
}

function extractRefreshToken(req: Request): string | undefined {
  const fromCookie = req.cookies?.[REFRESH_COOKIE_NAME] as unknown;
  if (typeof fromCookie === "string" && fromCookie.length > 0) {
    return fromCookie;
  }

  const body = req.body as { refreshToken?: unknown } | undefined;
  if (body && typeof body.refreshToken === "string" && body.refreshToken.length > 0) {
    return body.refreshToken;
  }

  const fromHeader = req.header("x-refresh-token");
  if (typeof fromHeader === "string" && fromHeader.length > 0) {
    return fromHeader;
  }

  return undefined;
}

function wantsBodyRefreshToken(req: Request): boolean {
  return req.header("x-token-delivery")?.toLowerCase() === "body";
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.validated?.body as LoginInput;
  const result = await authService.login(email, password);

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

  res.status(200).json({
    accessToken: result.accessToken,
    tokenType: result.tokenType,
    expiresIn: result.expiresIn,
    user: result.user,
    ...(wantsBodyRefreshToken(req) ? { refreshToken: result.refreshToken } : {}),
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const incomingToken = extractRefreshToken(req);

  try {
    const result = await authService.refresh(incomingToken);
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(),
    );

    res.status(200).json({
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      user: result.user,
      ...(wantsBodyRefreshToken(req)
        ? { refreshToken: result.refreshToken }
        : {}),
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const incomingToken = extractRefreshToken(req);
  await authService.logout(incomingToken);

  res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ message: "Logged out successfully" });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }

  const user = await authService.getMe(req.user.sub);
  res.status(200).json({ user });
}
