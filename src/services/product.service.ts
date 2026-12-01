import {
  ProductRepository,
  productRepository,
} from "../repositories/product.repository.js";
import type {
  CreateProductInput,
  PaginatedProductsResult,
  Product,
  ProductQueryParams,
  UpdateProductInput,
} from "../types/product.types.js";
import { ConflictError, NotFoundError } from "../utils/app-error.js";
import { generate14DigitId } from "../utils/crypto.js";

export class ProductService {
  constructor(
    private readonly products: ProductRepository = productRepository,
  ) {}

  public async listProducts(
    query: ProductQueryParams,
  ): Promise<PaginatedProductsResult> {
    const allProducts = await this.products.findAll();

    const categoryFilter = query.category?.trim().toLowerCase();
    const vendorFilter = query.vendor?.trim().toLowerCase();
    const tagFilter = query.tag?.trim().toLowerCase();
    const searchFilter = query.q?.trim().toLowerCase();

    const filtered = allProducts.filter((product) => {
      if (categoryFilter && product.category.toLowerCase() !== categoryFilter) {
        return false;
      }
      if (vendorFilter && product.vendor.toLowerCase() !== vendorFilter) {
        return false;
      }
      if (
        tagFilter &&
        !product.tags.some((tag) => tag.toLowerCase() === tagFilter)
      ) {
        return false;
      }
      if (query.inStock !== undefined && product.in_stock !== query.inStock) {
        return false;
      }
      if (query.minPrice !== undefined && product.price < query.minPrice) {
        return false;
      }
      if (query.maxPrice !== undefined && product.price > query.maxPrice) {
        return false;
      }
      if (searchFilter) {
        const matchesSearch =
          product.title.toLowerCase().includes(searchFilter) ||
          product.description.toLowerCase().includes(searchFilter) ||
          product.sku.toLowerCase().includes(searchFilter) ||
          product.tags.some((tag) => tag.toLowerCase().includes(searchFilter));
        if (!matchesSearch) {
          return false;
        }
      }
      return true;
    });

    const direction = query.sortOrder === "asc" ? 1 : -1;
    const sorted = [...filtered].sort((a, b) => {
      if (query.sortBy === "price") {
        return (a.price - b.price) * direction;
      }
      if (query.sortBy === "rating") {
        return (a.rating - b.rating) * direction;
      }
      return (Date.parse(a.created_at) - Date.parse(b.created_at)) * direction;
    });

    const total = sorted.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
    const offset = (query.page - 1) * query.limit;
    const data = sorted.slice(offset, offset + query.limit);

    return {
      data,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPrevPage: query.page > 1 && total > 0,
      },
    };
  }

  public async getProductById(id: string): Promise<Product> {
    const product = await this.products.findById(id);
    if (!product) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }
    return product;
  }

  public async createProduct(input: CreateProductInput): Promise<Product> {
    const existingBySku = await this.products.findBySku(input.sku);
    if (existingBySku) {
      throw new ConflictError(`Product with SKU '${input.sku}' already exists`);
    }

    const existingProducts = await this.products.findAll();
    const existingIds = new Set(existingProducts.map((item) => item.id));

    const newProduct: Product = {
      id: generate14DigitId(existingIds),
      sku: input.sku,
      title: input.title,
      description: input.description,
      vendor: input.vendor,
      category: input.category,
      tags: [...input.tags],
      price: input.price,
      compare_at_price: input.compare_at_price ?? null,
      currency: input.currency,
      image_url: input.image_url,
      in_stock: input.in_stock,
      stock_quantity: input.stock_quantity,
      weight_grams: input.weight_grams,
      rating: input.rating ?? 0,
      review_count: input.review_count ?? 0,
      created_at: new Date().toISOString(),
    };

    return this.products.create(newProduct);
  }

  public async updateProduct(
    id: string,
    input: UpdateProductInput,
  ): Promise<Product> {
    const existing = await this.products.findById(id);
    if (!existing) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    if (input.sku !== undefined) {
      const skuOwner = await this.products.findBySku(input.sku);
      if (skuOwner && skuOwner.id !== id) {
        throw new ConflictError(
          `Product with SKU '${input.sku}' already exists`,
        );
      }
    }

    const updates: Partial<Omit<Product, "id" | "created_at">> = {};
    if (input.sku !== undefined) updates.sku = input.sku;
    if (input.title !== undefined) updates.title = input.title;
    if (input.description !== undefined) updates.description = input.description;
    if (input.vendor !== undefined) updates.vendor = input.vendor;
    if (input.category !== undefined) updates.category = input.category;
    if (input.tags !== undefined) updates.tags = [...input.tags];
    if (input.price !== undefined) updates.price = input.price;
    if (input.compare_at_price !== undefined) {
      updates.compare_at_price = input.compare_at_price;
    }
    if (input.currency !== undefined) updates.currency = input.currency;
    if (input.image_url !== undefined) updates.image_url = input.image_url;
    if (input.stock_quantity !== undefined) {
      updates.stock_quantity = input.stock_quantity;
    }
    if (input.in_stock !== undefined) {
      updates.in_stock = input.in_stock;
    } else if (input.stock_quantity !== undefined) {
      updates.in_stock = input.stock_quantity > 0;
    }
    if (input.weight_grams !== undefined) {
      updates.weight_grams = input.weight_grams;
    }
    if (input.rating !== undefined) updates.rating = input.rating;
    if (input.review_count !== undefined) {
      updates.review_count = input.review_count;
    }

    const updated = await this.products.update(id, updates);
    if (!updated) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }
    return updated;
  }

  public async deleteProduct(id: string): Promise<Product> {
    const deleted = await this.products.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }
    return deleted;
  }
}

export const productService = new ProductService();
