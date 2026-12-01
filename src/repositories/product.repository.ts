import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import type { Product, ProductStoreData } from "../types/product.types.js";

export class ProductRepository {
  private cache: Product[] | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private readonly filePath: string;

  constructor(filePath: string = env.resolvedDataFilePath) {
    this.filePath = filePath;
  }

  private async ensureLoaded(): Promise<Product[]> {
    if (this.cache !== null) {
      return this.cache;
    }

    const raw = await fs.readFile(this.filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ProductStoreData>;
    if (!Array.isArray(parsed.products)) {
      throw new Error(`Invalid product dataset structure in ${this.filePath}`);
    }

    this.cache = parsed.products.map((product) => ({
      ...product,
      tags: [...product.tags],
    }));

    return this.cache;
  }

  private async persist(products: Product[]): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });

    const payload: ProductStoreData = { products };
    const serialized = `${JSON.stringify(payload, null, 2)}\n`;
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;

    await fs.writeFile(tempPath, serialized, "utf-8");
    await fs.rename(tempPath, this.filePath);
  }

  private enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(operation, operation);
    this.writeQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  public async findAll(): Promise<Product[]> {
    const products = await this.ensureLoaded();
    return products.map((product) => ({ ...product, tags: [...product.tags] }));
  }

  public async findById(id: string): Promise<Product | null> {
    const products = await this.ensureLoaded();
    const match = products.find((product) => product.id === id);
    return match ? { ...match, tags: [...match.tags] } : null;
  }

  public async findBySku(sku: string): Promise<Product | null> {
    const normalized = sku.trim().toLowerCase();
    const products = await this.ensureLoaded();
    const match = products.find(
      (product) => product.sku.trim().toLowerCase() === normalized,
    );
    return match ? { ...match, tags: [...match.tags] } : null;
  }

  public async create(product: Product): Promise<Product> {
    return this.enqueueWrite(async () => {
      const products = await this.ensureLoaded();
      const copy: Product = { ...product, tags: [...product.tags] };
      const updated = [...products, copy];
      await this.persist(updated);
      this.cache = updated;
      return { ...copy, tags: [...copy.tags] };
    });
  }

  public async update(
    id: string,
    updates: Partial<Omit<Product, "id" | "created_at">>,
  ): Promise<Product | null> {
    return this.enqueueWrite(async () => {
      const products = await this.ensureLoaded();
      const index = products.findIndex((product) => product.id === id);
      if (index === -1) {
        return null;
      }

      const existing = products[index];
      if (!existing) {
        return null;
      }

      const nextProduct: Product = {
        ...existing,
        ...updates,
        tags: updates.tags ? [...updates.tags] : [...existing.tags],
      };

      const nextList = [...products];
      nextList[index] = nextProduct;
      await this.persist(nextList);
      this.cache = nextList;
      return { ...nextProduct, tags: [...nextProduct.tags] };
    });
  }

  public async delete(id: string): Promise<Product | null> {
    return this.enqueueWrite(async () => {
      const products = await this.ensureLoaded();
      const index = products.findIndex((product) => product.id === id);
      if (index === -1) {
        return null;
      }

      const removed = products[index];
      if (!removed) {
        return null;
      }

      const nextList = products.filter((product) => product.id !== id);
      await this.persist(nextList);
      this.cache = nextList;
      return { ...removed, tags: [...removed.tags] };
    });
  }
}

export const productRepository = new ProductRepository();
