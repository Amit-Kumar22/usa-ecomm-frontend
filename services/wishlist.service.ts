import { apiFetch } from '../lib/api';
import type { WishlistPage } from '../types/wishlist.types';

export const wishlistService = {
  get: (token?: string | null, page = 0, size = 100) =>
    apiFetch<WishlistPage>(`/api/v1/me/wishlist?page=${page}&size=${size}`, {}, token ?? undefined),

  add: (productId: string, token?: string | null) =>
    apiFetch<void>(`/api/v1/me/wishlist/${encodeURIComponent(productId)}`, { method: 'PUT' }, token ?? undefined),

  remove: (productId: string, token?: string | null) =>
    apiFetch<void>(`/api/v1/me/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' }, token ?? undefined),
};
