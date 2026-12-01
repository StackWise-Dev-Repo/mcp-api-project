import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { AccessTokenPayload } from "./auth.types.js";

export interface ValidatedRequestData {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload | undefined;
      auth?: AuthInfo;
      validated?: ValidatedRequestData | undefined;
    }
  }
}

export {};
