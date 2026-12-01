import { Router } from "express";
import * as productController from "../controllers/product.controller.js";
import {
  requireAuth,
  requireRole,
  requireScope,
} from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  createProductSchema,
  productIdParamSchema,
  productQuerySchema,
  updateProductSchema,
} from "../validators/product.validator.js";

const productRouter = Router();

productRouter.get(
  "/",
  validate({ query: productQuerySchema }),
  asyncHandler(productController.listProducts),
);

productRouter.get(
  "/:id",
  validate({ params: productIdParamSchema }),
  asyncHandler(productController.getProductById),
);

productRouter.post(
  "/",
  requireAuth,
  requireRole("admin", "editor"),
  requireScope("products:write"),
  validate({ body: createProductSchema }),
  asyncHandler(productController.createProduct),
);

productRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin", "editor"),
  requireScope("products:write"),
  validate({ params: productIdParamSchema, body: updateProductSchema }),
  asyncHandler(productController.updateProduct),
);

productRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  requireScope("products:delete"),
  validate({ params: productIdParamSchema }),
  asyncHandler(productController.deleteProduct),
);

export { productRouter };
