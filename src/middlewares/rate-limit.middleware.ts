import rateLimit from "express-rate-limit";
import { TooManyRequestsError } from "../utils/app-error.js";

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(
      new TooManyRequestsError(
        "Rate limit exceeded. Please wait before sending more requests.",
      ),
    );
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(
      new TooManyRequestsError(
        "Too many authentication attempts. Please try again later.",
      ),
    );
  },
});
