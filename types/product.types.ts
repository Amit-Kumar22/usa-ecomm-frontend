export * from '../lib/products';
export * from './category.types';
export * from './variant.types';

import type { CategoryNode, CategoryRef, Money } from './category.types';
import type { AdminVariant, ProductVariant, StockStatus } from './variant.types';
import type { ProductRating } from './review.types';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type ProductType = 'FOOD' | 'APPAREL';

export interface SizeChartRow {
  size: string;
  values: string[];
}

export interface SizeChart {
  unit: 'IN' | 'CM';
  columns: string[];
  rows: SizeChartRow[];
}

export const APPAREL_GENDER_OPTIONS = [
  { value: 'WOMEN', label: 'Women' },
  { value: 'MEN', label: 'Men' },
  { value: 'GIRLS', label: 'Girls' },
  { value: 'BOYS', label: 'Boys' },
  { value: 'UNISEX', label: 'Unisex' },
] as const;

export const STITCH_TYPE_OPTIONS = [
  { value: 'STITCHED', label: 'Stitched' },
  { value: 'SEMI_STITCHED', label: 'Semi-stitched' },
  { value: 'UNSTITCHED', label: 'Unstitched' },
] as const;

export interface ApparelDetails {
  careInstructions?: string | null;
  fabric?: string | null;
  fabricComposition?: string | null;
  gender?: string | null;
  setContents?: string | null;
  stitchType?: string | null;
  workType?: string | null;
  sizeChart?: SizeChart | null;
}

export interface ApparelRequest {
  careInstructions?: string;
  fabric?: string;
  fabricComposition?: string;
  gender?: string;
  setContents?: string;
  stitchType?: string;
  workType?: string;
  sizeChart?: SizeChart;
}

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
  productType?: ProductType | null;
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
  productType: ProductType;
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
  fabric?: string | null;
  fabricComposition?: string | null;
  gender?: string | null;
  stitchType?: string | null;
  workType?: string | null;
  setContents?: string | null;
  careInstructions?: string | null;
  sizeChart?: SizeChart | null;
  apparel?: ApparelDetails | null;
  variants: AdminVariant[];
  images: AdminImageResponse[];
}

export interface ProductRequest {
  name: string;
  slug?: string;
  productType: ProductType;
  brand?: string;
  categoryId: string;
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  allergens?: Allergen[];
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
  apparel?: ApparelRequest;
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
  productType?: ProductType | null;
  shortDescription?: string | null;
  imageUrl?: string | null;
  colours?: Array<{ hex: string; name: string }>;
  sizes?: string[];
  veg?: boolean;
  price?: Money | null;
  compareAtPrice?: Money | null;
  rating?: ProductRating | null;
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
  productType?: ProductType | null;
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
  apparel?: ApparelDetails | null;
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

/** GET /api/v1/public/preorders?product={slug} — PublicPreorder (OpenAPI): one entry per variant with pre-order on. */
export interface PublicPreorder {
  /** Can be pre-ordered now: show "Pre-order" instead of "Out of stock". */
  available?: boolean;
  note?: string | null;
  /** Units left to pre-order. */
  remaining?: number | null;
  /** Expected dispatch date (YYYY-MM-DD). */
  shipsOn?: string | null;
  variantId?: string;
}
