import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { productRouter } from "./product.routes.js";

const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

apiRouter.get("/", (_req, res) => {
  res
    .status(200)
    .json({
      status: "ok",
      routes: "work with [/auth, /products] to get some data",
    });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/products", productRouter);

export { apiRouter };
