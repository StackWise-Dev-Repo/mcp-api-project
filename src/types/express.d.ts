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
      validated?: ValidatedRequestData | undefined;
    }
  }
}

export {};
