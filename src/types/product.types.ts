export interface Product {
  id: string;
  sku: string;
  title: string;
  description: string;
  vendor: string;
  category: string;
  tags: string[];
  price: number;
  compare_at_price: number | null;
  currency: string;
  image_url: string;
  in_stock: boolean;
  stock_quantity: number;
  weight_grams: number;
  rating: number;
  review_count: number;
  created_at: string;
}

export interface ProductStoreData {
  products: Product[];
}

export type ProductSortField = "price" | "created_at" | "rating";
export type SortOrder = "asc" | "desc";

export interface ProductQueryParams {
  category?: string | undefined;
  vendor?: string | undefined;
  tag?: string | undefined;
  inStock?: boolean | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  q?: string | undefined;
  sortBy: ProductSortField;
  sortOrder: SortOrder;
  page: number;
  limit: number;
}

export interface PaginatedProductsResult {
  data: Product[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface CreateProductInput {
  sku: string;
  title: string;
  description: string;
  vendor: string;
  category: string;
  tags: string[];
  price: number;
  compare_at_price?: number | null | undefined;
  currency: string;
  image_url: string;
  in_stock: boolean;
  stock_quantity: number;
  weight_grams: number;
  rating?: number | undefined;
  review_count?: number | undefined;
}

export type UpdateProductInput = Partial<CreateProductInput>;
