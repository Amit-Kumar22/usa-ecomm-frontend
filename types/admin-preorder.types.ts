/** GET /admin/preorders/variants and the PUT response (schema PreorderVariant). */
export interface AdminPreorderVariant {
  variantId: string;
  enabled?: boolean;
  /** Units that can be pre-ordered in total. */
  maxQuantity?: number | null;
  note?: string | null;
  /** Units pre-ordered and not cancelled. */
  ordered?: number | null;
  /** True when the variant has no stock now, so new orders become pre-orders. */
  outOfStock?: boolean;
  productName?: string | null;
  productSlug?: string | null;
  remaining?: number | null;
  /** YYYY-MM-DD expected dispatch date. */
  shipsOn?: string | null;
  sku?: string | null;
  variantName?: string | null;
}

/**
 * PUT /admin/preorders/variants/{variantId} (schema PreorderSettingsRequest).
 * enabled and maxQuantity (0-100000) are required; note (max 300) and shipsOn are optional.
 * The API asks for every field to be sent, so the form always sends all four.
 */
export interface PreorderSettingsRequest {
  enabled: boolean;
  maxQuantity: number;
  note?: string;
  shipsOn?: string;
}

/** POST /admin/preorders/allocate (schema PreorderAllocationResponse). */
export interface PreorderAllocationResponse {
  ordersAllocated: number;
}
