// Types for the admin "Fill with AI" product draft API
// (GET/POST /api/v1/admin/catalog/products/ai-draft), as published in the backend's OpenAPI spec.

import type { Allergen, NutritionFacts, ProductType, SizeChart } from './product.types';

/** AI provider that writes the draft; sent as `provider` on POST. */
export type ProductDraftProvider = 'GEMINI' | 'CLAUDE';

export interface ProductDraftStatus {
  enabled: boolean;
  /** Used when the request names no provider; null when off. */
  defaultProvider?: ProductDraftProvider | null;
  /** AI services set up on this server, default first. */
  providers?: Array<{ id: ProductDraftProvider; name?: string; model?: string }>;
}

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

/** Suggested variants come without prices. Weights and box sizes are estimates. */
export interface ProductDraftVariant {
  colour?: string;
  colourHex?: string;
  name?: string;
  size?: string;
  netWeightG?: number;
  shippingWeightG?: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
}

/** LABEL: read from a pack label or tag. PHOTO: seen in a photo. NOTES: from the notes. ESTIMATE: a guess. */
export type ProductDraftSource = 'LABEL' | 'PHOTO' | 'NOTES' | 'ESTIMATE';

export interface ProductDraftComplianceNote {
  code: string;
  message: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
}

export type ProductRewriteField = 'NAME' | 'SHORT_DESCRIPTION' | 'DESCRIPTION' | 'SEO_TITLE' | 'SEO_DESCRIPTION' | 'TAGS';

/** POST /admin/catalog/products/ai-draft/rewrite. */
export interface ProductRewriteRequest {
  field: ProductRewriteField;
  /** For TAGS, comma-separated. */
  currentValue?: string;
  details?: string;
  instruction?: string;
  productName?: string;
  productType?: ProductType;
  provider?: ProductDraftProvider;
}

export interface ProductRewriteResponse {
  field?: ProductRewriteField;
  generatedBy?: string;
  /** Up to 3, best first. Empty for TAGS. */
  options?: string[];
  /** TAGS only. */
  tags?: string[];
}

/** Field names match ProductRequest. Nothing is saved by the API. */
export interface ProductDraftResponse {
  allergens?: Allergen[];
  apparel?: ProductDraftApparel;
  brand?: string;
  categoryId?: string;
  compliance?: ProductDraftComplianceNote[];
  description?: string;
  /** Keyed by field name (name, ingredients, nutrition, hsCode, weights, ...). */
  fieldSources?: Record<string, ProductDraftSource>;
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
