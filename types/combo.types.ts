import type { Money } from './category.types';

/** Backend enum ComboRequest.discountType / Combo.discountType. */
export type ComboDiscountType = 'PERCENTAGE' | 'FLAT';

/** A money value with today's price (Combo.regularPrice, comboPrice, ...). */
export type ComboPrice = Money;

/** One variant in a combo, with today's prices (schema ComboItem). */
export interface ComboItem {
  available?: boolean;
  imageUrl?: string | null;
  productId?: string;
  productName?: string;
  productSlug?: string;
  /** Units of this variant in one set. */
  quantity: number;
  regularUnitPrice?: ComboPrice | null;
  unitPrice?: ComboPrice | null;
  variantId: string;
  variantName?: string;
}

/** A buy-together deal with today's prices (schema Combo). */
export interface Combo {
  comboId: string;
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  active: boolean;
  /** Every item can be bought now in the set quantity. Separate from `active`. */
  available?: boolean;
  discountType: ComboDiscountType | string;
  /** FLAT only. */
  amountOff?: ComboPrice | null;
  /** PERCENTAGE only. */
  percentOff?: number | null;
  /** One set at regular (compare-at) prices. */
  regularPrice?: ComboPrice | null;
  /** One set at today's selling prices, before the combo discount. */
  setPrice?: ComboPrice | null;
  /** What one set costs with the combo discount. */
  comboPrice?: ComboPrice | null;
  /** setPrice - comboPrice. */
  saving?: ComboPrice | null;
  items: ComboItem[];
  sortOrder?: number;
  validFrom?: string | null;
  validTo?: string | null;
}

/** GET /api/v1/admin/combos (schema PageResponseCombo). */
export interface ComboListResponse {
  content: Combo[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type ComboSortField = 'name' | 'sortOrder' | 'createdAt' | 'validTo';

export interface ComboListParams {
  q?: string;
  active?: boolean;
  page?: number;
  size?: number;
  /** "property,ASC|DESC". */
  sort?: string;
}

/** Schema ComboItemRequest: only these two fields. */
export interface ComboItemRequest {
  variantId: string;
  /** 1-20 units of this variant in one set. */
  quantity: number;
}

/**
 * Schema ComboRequest. FLAT sends amountOff (USD), PERCENTAGE sends percentOff;
 * 1-10 different variants with at least 2 units in a set.
 */
export interface CreateComboRequest {
  active: boolean;
  discountType: ComboDiscountType;
  amountOff?: number;
  percentOff?: number;
  description?: string;
  imageUrl?: string;
  items: ComboItemRequest[];
  name: string;
  slug?: string;
  sortOrder?: number;
  validFrom?: string;
  validTo?: string;
}

/** PUT replaces the combo with the same body. */
export type UpdateComboRequest = CreateComboRequest;
