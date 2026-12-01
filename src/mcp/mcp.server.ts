import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { z } from "zod";
import { userRepository } from "../repositories/user.repository.js";
import { productService } from "../services/product.service.js";
import type { AuthScope, PublicUser, UserRole } from "../types/auth.types.js";
import type { CreateProductInput, UpdateProductInput } from "../types/product.types.js";
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from "../utils/app-error.js";

function jsonResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(error: unknown) {
  if (error instanceof AppError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              error: {
                code: error.code,
                statusCode: error.statusCode,
                message: error.message,
                ...(error.details !== undefined ? { details: error.details } : {}),
              },
            },
            null,
            2,
          ),
        },
      ],
    };
  }

  const message = error instanceof Error ? error.message : "Unknown MCP tool error";
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: { code: "INTERNAL_ERROR", message } }, null, 2),
      },
    ],
  };
}

async function assertAuthorizedUser(
  authInfo: AuthInfo | undefined,
  allowedRoles?: UserRole[],
  requiredScopes?: AuthScope[],
): Promise<PublicUser> {
  if (!authInfo?.clientId) {
    throw new UnauthorizedError(
      "Authentication required. Provide a valid Bearer access token.",
    );
  }

  const user = await userRepository.findById(authInfo.clientId);
  if (!user) {
    throw new UnauthorizedError("Authenticated user is invalid or does not exist.");
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new ForbiddenError(
      `Insufficient role. Required one of: ${allowedRoles.join(", ")}`,
    );
  }

  if (requiredScopes && requiredScopes.length > 0) {
    const scopeSet = new Set(user.scopes);
    const missing = requiredScopes.filter((scope) => !scopeSet.has(scope));
    if (missing.length > 0) {
      throw new ForbiddenError(`Insufficient scope. Missing: ${missing.join(", ")}`);
    }
  }

  return userRepository.toPublicUser(user);
}

const listProductsInputSchema = {
  category: z.string().trim().min(1).optional(),
  vendor: z.string().trim().min(1).optional(),
  tag: z.string().trim().min(1).optional(),
  inStock: z.boolean().optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  q: z.string().trim().min(1).optional(),
  sortBy: z.enum(["price", "created_at", "rating"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(10),
};

const productIdSchema = {
  id: z
    .string()
    .regex(/^\d{14}$/, "Product ID must be a 14-digit numeric string"),
};

const createProductInputSchema = {
  sku: z.string().trim().min(2).max(64),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(1).max(2000),
  vendor: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  price: z.number().finite().min(0),
  compare_at_price: z.number().finite().min(0).nullable().optional(),
  currency: z.string().trim().length(3).toUpperCase().default("USD"),
  image_url: z.string().trim().url(),
  in_stock: z.boolean().optional(),
  stock_quantity: z.number().int().min(0),
  weight_grams: z.number().finite().min(0),
  rating: z.number().finite().min(0).max(5).optional(),
  review_count: z.number().int().min(0).optional(),
};

const updateProductInputSchema = {
  id: productIdSchema.id,
  sku: z.string().trim().min(2).max(64).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(1).max(2000).optional(),
  vendor: z.string().trim().min(1).max(120).optional(),
  category: z.string().trim().min(1).max(120).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  price: z.number().finite().min(0).optional(),
  compare_at_price: z.number().finite().min(0).nullable().optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  image_url: z.string().trim().url().optional(),
  in_stock: z.boolean().optional(),
  stock_quantity: z.number().int().min(0).optional(),
  weight_grams: z.number().finite().min(0).optional(),
  rating: z.number().finite().min(0).max(5).optional(),
  review_count: z.number().int().min(0).optional(),
};

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "mcp-api-project",
    version: "1.0.0",
  });

  server.registerTool(
    "list_products",
    {
      title: "List Products",
      description:
        "List products with optional filtering, search query, sorting, and pagination.",
      inputSchema: listProductsInputSchema,
    },
    async (args) => {
      try {
        if (
          args.minPrice !== undefined &&
          args.maxPrice !== undefined &&
          args.minPrice > args.maxPrice
        ) {
          throw new BadRequestError("minPrice cannot be greater than maxPrice");
        }
        const result = await productService.listProducts(args);
        return jsonResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_product",
    {
      title: "Get Product",
      description: "Fetch a single product by its 14-digit numeric ID.",
      inputSchema: productIdSchema,
    },
    async ({ id }) => {
      try {
        const product = await productService.getProductById(id);
        return jsonResult({ data: product });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "whoami",
    {
      title: "Current Authenticated User",
      description:
        "Verify and return the currently authenticated user's profile, role, and scopes.",
    },
    async (extra) => {
      try {
        const user = await assertAuthorizedUser(extra.authInfo);
        return jsonResult({ user });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "create_product",
    {
      title: "Create Product",
      description:
        "Create a new product (requires authenticated admin or editor with products:write scope).",
      inputSchema: createProductInputSchema,
    },
    async (args, extra) => {
      try {
        const actor = await assertAuthorizedUser(
          extra.authInfo,
          ["admin", "editor"],
          ["products:write"],
        );

        const input: CreateProductInput = {
          sku: args.sku,
          title: args.title,
          description: args.description,
          vendor: args.vendor,
          category: args.category,
          tags: args.tags,
          price: args.price,
          compare_at_price: args.compare_at_price ?? null,
          currency: args.currency,
          image_url: args.image_url,
          in_stock: args.in_stock ?? args.stock_quantity > 0,
          stock_quantity: args.stock_quantity,
          weight_grams: args.weight_grams,
          rating: args.rating ?? 0,
          review_count: args.review_count ?? 0,
        };

        const created = await productService.createProduct(input);
        return jsonResult({ data: created, actorId: actor.id });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "update_product",
    {
      title: "Update Product",
      description:
        "Partially update an existing product by 14-digit ID (requires authenticated admin or editor with products:write scope).",
      inputSchema: updateProductInputSchema,
    },
    async ({ id, ...fields }, extra) => {
      try {
        const actor = await assertAuthorizedUser(
          extra.authInfo,
          ["admin", "editor"],
          ["products:write"],
        );

        const hasUpdates = Object.values(fields).some(
          (value) => value !== undefined,
        );
        if (!hasUpdates) {
          throw new BadRequestError(
            "At least one field must be provided for update",
          );
        }

        const updates: UpdateProductInput = {};
        if (fields.sku !== undefined) updates.sku = fields.sku;
        if (fields.title !== undefined) updates.title = fields.title;
        if (fields.description !== undefined) updates.description = fields.description;
        if (fields.vendor !== undefined) updates.vendor = fields.vendor;
        if (fields.category !== undefined) updates.category = fields.category;
        if (fields.tags !== undefined) updates.tags = fields.tags;
        if (fields.price !== undefined) updates.price = fields.price;
        if (fields.compare_at_price !== undefined) {
          updates.compare_at_price = fields.compare_at_price;
        }
        if (fields.currency !== undefined) updates.currency = fields.currency;
        if (fields.image_url !== undefined) updates.image_url = fields.image_url;
        if (fields.in_stock !== undefined) updates.in_stock = fields.in_stock;
        if (fields.stock_quantity !== undefined) {
          updates.stock_quantity = fields.stock_quantity;
        }
        if (fields.weight_grams !== undefined) {
          updates.weight_grams = fields.weight_grams;
        }
        if (fields.rating !== undefined) updates.rating = fields.rating;
        if (fields.review_count !== undefined) {
          updates.review_count = fields.review_count;
        }

        const updated = await productService.updateProduct(id, updates);
        return jsonResult({ data: updated, actorId: actor.id });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "delete_product",
    {
      title: "Delete Product",
      description:
        "Delete a product by 14-digit ID (requires authenticated admin with products:delete scope).",
      inputSchema: productIdSchema,
    },
    async ({ id }, extra) => {
      try {
        const actor = await assertAuthorizedUser(
          extra.authInfo,
          ["admin"],
          ["products:delete"],
        );

        const deleted = await productService.deleteProduct(id);
        return jsonResult({
          message: "Product deleted",
          data: deleted,
          actorId: actor.id,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  return server;
}
