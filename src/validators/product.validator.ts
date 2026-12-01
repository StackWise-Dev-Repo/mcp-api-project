import { z } from "zod";

const booleanQuerySchema = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

export const productIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{14}$/, "Product ID must be a 14-digit numeric string"),
});

export const productQuerySchema = z
  .object({
    category: z.string().trim().min(1).optional(),
    vendor: z.string().trim().min(1).optional(),
    tag: z.string().trim().min(1).optional(),
    inStock: booleanQuerySchema.optional(),
    minPrice: z.coerce.number().min(0, "minPrice must be >= 0").optional(),
    maxPrice: z.coerce.number().min(0, "maxPrice must be >= 0").optional(),
    q: z.string().trim().min(1).optional(),
    sortBy: z.enum(["price", "created_at", "rating"]).default("created_at"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(1, "page must be >= 1").default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, "limit must be >= 1")
      .max(100, "limit must be <= 100")
      .default(10),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minPrice"],
        message: "minPrice cannot be greater than maxPrice",
      });
    }
  });

const baseProductFields = {
  sku: z.string().trim().min(2, "SKU must be at least 2 characters").max(64),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200),
  description: z.string().trim().min(1, "Description is required").max(2000),
  vendor: z.string().trim().min(1, "Vendor is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(120),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  price: z.number().finite().min(0, "Price must be >= 0"),
  compare_at_price: z
    .number()
    .finite()
    .min(0, "compare_at_price must be >= 0")
    .nullable()
    .optional(),
  currency: z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code")
    .toUpperCase()
    .default("USD"),
  image_url: z.string().trim().url("image_url must be a valid URL"),
  in_stock: z.boolean().optional(),
  stock_quantity: z
    .number()
    .int("stock_quantity must be an integer")
    .min(0, "stock_quantity must be >= 0"),
  weight_grams: z.number().finite().min(0, "weight_grams must be >= 0"),
  rating: z.number().finite().min(0).max(5).optional(),
  review_count: z.number().int().min(0).optional(),
};

export const createProductSchema = z
  .object(baseProductFields)
  .strict()
  .transform((data) => ({
    ...data,
    compare_at_price: data.compare_at_price ?? null,
    in_stock: data.in_stock ?? data.stock_quantity > 0,
    rating: data.rating ?? 0,
    review_count: data.review_count ?? 0,
  }));

export const updateProductSchema = z
  .object({
    sku: baseProductFields.sku.optional(),
    title: baseProductFields.title.optional(),
    description: baseProductFields.description.optional(),
    vendor: baseProductFields.vendor.optional(),
    category: baseProductFields.category.optional(),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    price: baseProductFields.price.optional(),
    compare_at_price: baseProductFields.compare_at_price,
    currency: z
      .string()
      .trim()
      .length(3, "Currency must be a 3-letter ISO code")
      .toUpperCase()
      .optional(),
    image_url: baseProductFields.image_url.optional(),
    in_stock: baseProductFields.in_stock,
    stock_quantity: baseProductFields.stock_quantity.optional(),
    weight_grams: baseProductFields.weight_grams.optional(),
    rating: baseProductFields.rating,
    review_count: baseProductFields.review_count,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });
