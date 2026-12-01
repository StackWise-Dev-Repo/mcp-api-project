import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { authRateLimiter } from "../middlewares/rate-limit.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/async-handler.js";
import { loginSchema, refreshBodySchema } from "../validators/auth.validator.js";

const authRouter = Router();

authRouter.post(
  "/login",
  authRateLimiter,
  validate({ body: loginSchema }),
  asyncHandler(authController.login),
);

authRouter.post(
  "/refresh",
  authRateLimiter,
  validate({ body: refreshBodySchema }),
  asyncHandler(authController.refresh),
);

authRouter.post(
  "/logout",
  validate({ body: refreshBodySchema }),
  asyncHandler(authController.logout),
);

authRouter.get("/me", requireAuth, asyncHandler(authController.me));

export { authRouter };
