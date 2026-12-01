import type { Money } from './category.types';
export type { Money };

export interface CartItem {
  compareAtPrice?: Money | null;
  imageUrl?: string | null;
  issues?: string[];
  lineTotal?: Money;
  maxQuantity?: number;
  previousUnitPrice?: Money | null;
  productId?: string;
  productName?: string;
  productSlug?: string;
  quantity: number;
  sku?: string;
  unitPrice?: Money;
  variantId: string;
  variantName?: string;
}

export interface Cart {
  cartToken?: string | null;
  itemCount: number;
  items: CartItem[];
  readyForCheckout: boolean;
  subtotal?: Money;
}

export interface AddCartItemRequest {
  quantity: number;
  variantId: string;
}

export interface UpdateCartItemRequest {
  quantity: number;
}
