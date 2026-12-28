import type { Money } from './category.types';
export type { Money };

export type CartIssue = 'PRICE_CHANGED' | 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | 'MAX_QUANTITY_EXCEEDED';

/** GET /api/v1/cart — CartItem (OpenAPI). */
export interface CartItem {
  compareAtPrice?: Money | null;
  imageUrl?: string | null;
  /** Empty when the line is fine. */
  issues?: Array<CartIssue | string>;
  lineTotal?: Money;
  /** Most that can be ordered now: the smaller of the per-order limit and live stock. */
  maxQuantity?: number;
  /** Set only with PRICE_CHANGED: the price the shopper last accepted. */
  previousUnitPrice?: Money | null;
  productId?: string;
  productName?: string;
  productSlug?: string;
  quantity: number;
  sku?: string;
  /** Current price, checked on every read. */
  unitPrice?: Money;
  /** Variant publicId; used to update or remove this line. */
  variantId: string;
  variantName?: string;
}

/** A combo offer found in the cart — CartCombo (OpenAPI). */
export interface CartCombo {
  comboId?: string;
  name?: string;
  saving?: Money | null;
  /** Complete sets in the cart. */
  sets?: number;
  slug?: string;
}

/**
 * Progress towards free shipping — CartFreeShipping (OpenAPI). Counts the subtotal less combo
 * savings; the checkout preview has the final word.
 */
export interface CartFreeShipping {
  /** 0 to 100. */
  progressPercent?: number;
  qualified?: boolean;
  /** Zero once the threshold is reached. */
  remaining?: Money;
  threshold?: Money;
}

/** GET /api/v1/cart — Cart (OpenAPI). */
export interface Cart {
  /** Guests only; null for signed-in users and empty new carts. */
  cartToken?: string | null;
  /** Saving from combo offers in the cart; applied at checkout. */
  comboDiscount?: Money | null;
  combos?: CartCombo[] | null;
  /** Null when shipping is never free. */
  freeShipping?: CartFreeShipping | null;
  /** Total units. */
  itemCount: number;
  items: CartItem[];
  /** False when the cart is empty or a line has a blocking issue. */
  readyForCheckout: boolean;
  /** Current prices; unavailable lines are not counted. Before combo savings. */
  subtotal?: Money;
}

/** POST /api/v1/cart/items. quantity 1–99 is added to what is already in the cart. */
export interface AddCartItemRequest {
  quantity: number;
  variantId: string;
}

/** PUT /api/v1/cart/items/{variantId}. quantity 1–99 is the new total. */
export interface UpdateCartItemRequest {
  quantity: number;
}
