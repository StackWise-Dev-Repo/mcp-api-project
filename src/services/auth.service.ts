import { env } from "../config/env.js";
import {
  SessionRepository,
  sessionRepository,
} from "../repositories/session.repository.js";
import {
  UserRepository,
  userRepository,
} from "../repositories/user.repository.js";
import type { AuthTokensResult, PublicUser } from "../types/auth.types.js";
import { UnauthorizedError } from "../utils/app-error.js";
import { generateId, hashSha256, verifyPassword } from "../utils/crypto.js";
import {
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";

export class AuthService {
  constructor(
    private readonly users: UserRepository = userRepository,
    private readonly sessions: SessionRepository = sessionRepository,
  ) {}

  private async issueTokenPair(
    userId: string,
    familyId: string,
  ): Promise<AuthTokensResult> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedError("User account not found");
    }

    const accessToken = signAccessToken({
      sub: user.id,
      role: user.role,
      scopes: user.scopes,
      jti: generateId(),
    });

    const refreshToken = signRefreshToken({
      sub: user.id,
      familyId,
      jti: generateId(),
      type: "refresh",
    });

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
    ).toISOString();

    await this.sessions.create({
      id: generateId(),
      userId: user.id,
      tokenHash: hashSha256(refreshToken),
      familyId,
      expiresAt,
      revokedAt: null,
      replacedByHash: null,
      createdAt: now.toISOString(),
    });

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      user: this.users.toPublicUser(user),
    };
  }

  public async login(email: string, password: string): Promise<AuthTokensResult> {
    const user = await this.users.findByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const familyId = generateId();
    return this.issueTokenPair(user.id, familyId);
  }

  public async refresh(refreshToken: string | undefined): Promise<AuthTokensResult> {
    if (!refreshToken) {
      throw new UnauthorizedError("Refresh token is required");
    }

    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = hashSha256(refreshToken);
    const existingSession = await this.sessions.findByTokenHash(tokenHash);

    if (!existingSession) {
      // Token is validly signed but unknown to the session store — revoke the family defensively
      await this.sessions.revokeFamily(payload.familyId, new Date().toISOString());
      throw new UnauthorizedError("Refresh session is invalid or has been revoked");
    }

    const nowIso = new Date().toISOString();

    // Reuse detection: an already-rotated or revoked refresh token was presented again
    if (existingSession.revokedAt !== null || existingSession.replacedByHash !== null) {
      await this.sessions.revokeFamily(existingSession.familyId, nowIso);
      throw new UnauthorizedError(
        "Refresh token reuse detected. Session family has been revoked.",
      );
    }

    if (new Date(existingSession.expiresAt).getTime() <= Date.now()) {
      await this.sessions.revokeFamily(existingSession.familyId, nowIso);
      throw new UnauthorizedError("Refresh token has expired");
    }

    const result = await this.issueTokenPair(
      existingSession.userId,
      existingSession.familyId,
    );

    const replacementHash = hashSha256(result.refreshToken);
    await this.sessions.markRotated(tokenHash, replacementHash, nowIso);

    return result;
  }

  public async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const nowIso = new Date().toISOString();
    const tokenHash = hashSha256(refreshToken);
    const session = await this.sessions.findByTokenHash(tokenHash);

    if (session) {
      await this.sessions.revokeFamily(session.familyId, nowIso);
      return;
    }

    try {
      const payload = verifyRefreshToken(refreshToken);
      await this.sessions.revokeFamily(payload.familyId, nowIso);
    } catch {
      // Logout remains idempotent even if the client passes an expired/invalid token
    }
  }

  public async getMe(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedError("Authenticated user not found");
    }
    return this.users.toPublicUser(user);
  }
}

export const authService = new AuthService();
