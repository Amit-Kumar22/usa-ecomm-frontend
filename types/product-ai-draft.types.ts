// Types for the admin "Fill with AI" product draft API
// (GET/POST /api/v1/admin/catalog/products/ai-draft), as published in the backend's OpenAPI spec.

import type { Allergen, NutritionFacts, ProductType, SizeChart } from './product.types';

export interface ProductDraftStatus {
  enabled: boolean;
}

/** AI provider that writes the draft; sent as `provider` on POST. */
export type ProductDraftProvider = 'GEMINI' | 'CLAUDE';

export interface ProductDraftRequest {
  /** READY media asset publicIds, in display order. */
  mediaAssetIds: string[];
  notes?: string;
  /** Which AI writes the draft. */
  provider?: ProductDraftProvider;
  /** Optional on the API; when set, the draft is for this type. */
  productType?: ProductType;
}

export interface ProductDraftApparel {
  careInstructions?: string;
  fabric?: string;
  fabricComposition?: string;
  gender?: string;
  setContents?: string;
  /** Never suggested by the API. */
  sizeChart?: SizeChart;
  stitchType?: string;
  workType?: string;
}

export interface ProductDraftImage {
  altText?: string;
  mediaAssetId?: string;
}

/** Suggested variants come without prices or weights. */
export interface ProductDraftVariant {
  colour?: string;
  colourHex?: string;
  name?: string;
  size?: string;
}

/** Field names match ProductRequest. Nothing is saved by the API. */
export interface ProductDraftResponse {
  allergens?: Allergen[];
  apparel?: ProductDraftApparel;
  brand?: string;
  categoryId?: string;
  description?: string;
  fragile?: boolean;
  generatedBy?: string;
  hsCode?: string;
  images?: ProductDraftImage[];
  ingredients?: string;
  name?: string;
  nutrition?: NutritionFacts;
  originPlace?: string;
  productType?: ProductType;
  seoDescription?: string;
  seoTitle?: string;
  shelfLifeDays?: number;
  shortDescription?: string;
  storageInstructions?: string;
  tags?: string[];
  variants?: ProductDraftVariant[];
  veg?: boolean;
  warnings?: string[];
}
