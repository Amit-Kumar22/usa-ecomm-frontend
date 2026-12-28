import { apiFetch } from '../lib/api';
import type { ProductSummary } from '../types/product.types';
import type { RecentlyViewedRequest } from '../types/recently-viewed.types';

const PATH = '/api/v1/me/recently-viewed';

/** A signed-in customer's history. Guests use publicProductService.bySlugs. */
export const recentlyViewedService = {
  /** Newest first; the API leaves hidden products out. */
  list: (token: string, limit = 12) =>
    apiFetch<ProductSummary[] | null>(`${PATH}?limit=${limit}`, { cache: 'no-store' }, token)
      .then((res) => (Array.isArray(res) ? res : [])),

  /** One slug after a product page opens, or the whole guest list after sign-in. */
  record: (slugs: string[], token: string) => {
    const body: RecentlyViewedRequest = { slugs };
    return apiFetch<void>(PATH, { method: 'POST', body: JSON.stringify(body) }, token);
  },

  clear: (token: string) => apiFetch<void>(PATH, { method: 'DELETE' }, token),
};
