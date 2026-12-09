export * from '../lib/products';
export * from './category.types';
export * from './variant.types';

import type { CategoryNode, CategoryRef, Money } from './category.types';
import type { AdminVariant, ProductVariant, StockStatus } from './variant.types';
import type { ProductRating } from './review.types';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export const ALLERGEN_OPTIONS = [
  { value: 'MILK', label: 'Milk' },
  { value: 'EGG', label: 'Egg' },
  { value: 'FISH', label: 'Fish' },
  { value: 'CRUSTACEAN_SHELLFISH', label: 'Crustacean Shellfish' },
  { value: 'TREE_NUTS', label: 'Tree Nuts' },
  { value: 'PEANUTS', label: 'Peanuts' },
  { value: 'WHEAT', label: 'Wheat' },
  { value: 'SOY', label: 'Soy' },
  { value: 'SESAME', label: 'Sesame' },
] as const;

export type Allergen = (typeof ALLERGEN_OPTIONS)[number]['value'];

export interface NutritionFacts {
  servingSize?: string;
  servingsPerContainer?: string;
  caloriesKcal?: number | null;
  totalFatMg?: number | null;
  saturatedFatMg?: number | null;
  transFatMg?: number | null;
  cholesterolMg?: number | null;
  sodiumMg?: number | null;
  totalCarbohydrateMg?: number | null;
  dietaryFiberMg?: number | null;
  totalSugarsMg?: number | null;
  addedSugarsMg?: number | null;
  proteinMg?: number | null;
}

export interface AdminImageResponse {
  publicId: string;
  mediaAssetId: string;
  url: string;
  altText: string;
  sortOrder: number;
  variantId?: string | null;
}

export interface ProductImage {
  publicId: string;
  url: string;
  altText: string;
  variantId?: string | null;
}

export interface ProductImageCreateRequest {
  mediaAssetId: string;
  altText: string;
  sortOrder?: number;
  variantId?: string | null;
}

export interface ProductImageUpdateRequest {
  altText: string;
  sortOrder?: number;
  variantId?: string | null;
}

export interface MediaAsset {
  publicId: string;
  url: string;
  key?: string;
  contentType?: string;
  sizeBytes?: number;
  status: 'PENDING' | 'READY';
  createdAt?: string;
}

export interface AdminProductSummary {
  publicId: string;
  slug: string;
  name: string;
  categoryName?: string | null;
  status: ProductStatus;
  minPrice?: Money | null;
  variantCount: number;
  updatedAt: string;
  imageUrl?: string | null;
  sku?: string | null;
}

export interface AdminProduct {
  publicId: string;
  slug: string;
  name: string;
  brand?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  ingredients?: string | null;
  allergens: Allergen[];
  nutrition?: NutritionFacts | null;
  countryOfOrigin?: string | null;
  originPlace?: string | null;
  originStory?: string | null;
  veg?: boolean;
  fragile?: boolean;
  shelfLifeDays?: number | null;
  hsCode?: string | null;
  storageInstructions?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  tags: string[];
  status: ProductStatus;
  popularityScore?: number;
  publishedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  variants: AdminVariant[];
  images: AdminImageResponse[];
}

export interface ProductRequest {
  name: string;
  slug?: string;
  brand?: string;
  categoryId: string;
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  allergens: Allergen[];
  nutrition?: NutritionFacts;
  originPlace?: string;
  originStory?: string;
  veg?: boolean;
  fragile?: boolean;
  shelfLifeDays?: number | null;
  hsCode?: string;
  storageInstructions?: string;
  seoTitle?: string;
  seoDescription?: string;
  tags: string[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ProductSummary {
  publicId: string;
  slug: string;
  name: string;
  shortDescription?: string | null;
  imageUrl?: string | null;
  veg?: boolean;
  price?: Money | null;
  compareAtPrice?: Money | null;
  defaultVariantId?: string | null;
  defaultVariantName?: string | null;
  variantCount: number;
  stockStatus: StockStatus;
  tags: string[];
}

export interface ProductDetail {
  publicId: string;
  slug: string;
  name: string;
  rating?: ProductRating | null;
  brand?: string | null;
  category?: CategoryRef | null;
  breadcrumbs?: CategoryRef[];
  shortDescription?: string | null;
  description?: string | null;
  ingredients?: string | null;
  allergens: Allergen[];
  nutrition?: NutritionFacts | null;
  countryOfOrigin?: string | null;
  originPlace?: string | null;
  originStory?: string | null;
  veg?: boolean;
  fragile?: boolean;
  shelfLifeDays?: number | null;
  storageInstructions?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  tags: string[];
  stockStatus: StockStatus;
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface Banner {
  publicId: string;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  linkType?: 'NONE' | 'PRODUCT' | 'CATEGORY' | 'COLLECTION' | 'URL';
  linkTarget?: string;
  placement?: 'HOME_HERO' | 'HOME_STRIP';
}

export interface HomeCollection {
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string;
  products: ProductSummary[];
}

export interface HomeFeed {
  heroBanners: Banner[];
  stripBanners: Banner[];
  categories: CategoryNode[];
  collections: HomeCollection[];
  bestSellers: ProductSummary[];
}

export interface ApiProduct {
  id: number | string;
  name: string;
  slug?: string;
  description?: string;
  price: number;
  oldPrice?: number;
  rating?: number;
  reviews?: number;
  weight?: string;
  packSizes?: string[];
  category?: string;
  categories?: string[];
  image?: string;
  imageUrl?: string;
  bestseller?: boolean;
  newest?: boolean;
  inStock?: boolean;
  stock?: number;
  ingredients?: string;
  allergens?: string;
  nutrition?: string;
  available?: boolean;
}
