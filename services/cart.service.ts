import { apiFetch } from '../lib/api';
import type { AddCartItemRequest, Cart, UpdateCartItemRequest } from '../types/cart.types';

function headers(cartToken?: string | null) {
  return cartToken ? { 'X-Cart-Token': cartToken } : undefined;
}

export const cartService = {
  get: (token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>('/api/v1/cart', { headers: headers(cartToken) }, token ?? undefined),

  clear: (token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>('/api/v1/cart', { method: 'DELETE', headers: headers(cartToken) }, token ?? undefined),

  addItem: (data: AddCartItemRequest, token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>(
      '/api/v1/cart/items',
      { method: 'POST', body: JSON.stringify(data), headers: headers(cartToken) },
      token ?? undefined,
    ),

  updateItem: (variantId: string, data: UpdateCartItemRequest, token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>(
      `/api/v1/cart/items/${encodeURIComponent(variantId)}`,
      { method: 'PUT', body: JSON.stringify(data), headers: headers(cartToken) },
      token ?? undefined,
    ),

  removeItem: (variantId: string, token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>(
      `/api/v1/cart/items/${encodeURIComponent(variantId)}`,
      { method: 'DELETE', headers: headers(cartToken) },
      token ?? undefined,
    ),

  /**
   * POST /cart/combos/{comboId}?sets=n — adds every item of the combo times sets in one call
   * (stock and limits checked for each item first). Returns the cart; a guest without a token
   * gets a new cart and its cartToken.
   */
  addComboToCart: (comboId: string, sets: number, token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>(
      `/api/v1/cart/combos/${encodeURIComponent(comboId)}?sets=${encodeURIComponent(String(sets))}`,
      { method: 'POST', headers: headers(cartToken) },
      token ?? undefined,
    ),

  acceptPrices: (token?: string | null, cartToken?: string | null) =>
    apiFetch<Cart>(
      '/api/v1/cart/accept-prices',
      { method: 'POST', headers: headers(cartToken) },
      token ?? undefined,
    ),

  merge: (cartToken: string, token: string | null) =>
    apiFetch<Cart>(
      '/api/v1/cart/merge',
      { method: 'POST', headers: { 'X-Cart-Token': cartToken } },
      token ?? undefined,
    ),
};
