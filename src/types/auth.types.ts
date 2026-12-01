export type UserRole = "admin" | "editor" | "viewer";

export type AuthScope =
  | "products:read"
  | "products:write"
  | "products:delete"
  | "auth:read";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  scopes: AuthScope[];
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  scopes: AuthScope[];
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  scopes: AuthScope[];
  jti: string;
}

export interface RefreshTokenPayload {
  sub: string;
  familyId: string;
  jti: string;
  type: "refresh";
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: string;
  revokedAt: string | null;
  replacedByHash: string | null;
  createdAt: string;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: string;
  user: PublicUser;
}
