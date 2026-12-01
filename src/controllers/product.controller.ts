import type { Request, Response } from "express";
import { productService } from "../services/product.service.js";
import type {
  CreateProductInput,
  ProductQueryParams,
  UpdateProductInput,
} from "../types/product.types.js";

export async function listProducts(req: Request, res: Response): Promise<void> {
  const query = req.validated?.query as ProductQueryParams;
  const result = await productService.listProducts(query);
  res.status(200).json(result);
}

export async function getProductById(
  req: Request,
  res: Response,
): Promise<void> {
  const { id } = req.validated?.params as { id: string };
  const product = await productService.getProductById(id);
  res.status(200).json({ data: product });
}

export async function createProduct(
  req: Request,
  res: Response,
): Promise<void> {
  const payload = req.validated?.body as CreateProductInput;
  const created = await productService.createProduct(payload);
  res.status(201).json({ data: created });
}

export async function updateProduct(
  req: Request,
  res: Response,
): Promise<void> {
  const { id } = req.validated?.params as { id: string };
  const payload = req.validated?.body as UpdateProductInput;
  const updated = await productService.updateProduct(id, payload);
  res.status(200).json({ data: updated });
}

export async function deleteProduct(
  req: Request,
  res: Response,
): Promise<void> {
  const { id } = req.validated?.params as { id: string };
  const deleted = await productService.deleteProduct(id);
  res.status(200).json({ message: "Product deleted", data: deleted });
}
