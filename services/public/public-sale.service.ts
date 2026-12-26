import { apiFetch } from '../../lib/api';
import type { Sale } from '../../types/sale.types';

let listInFlight: Promise<Sale[]> | null = null;

export const publicSaleService = {
  /** GET /public/sales — current and upcoming sales, soonest start first (a plain array). */
  getPublicSales(): Promise<Sale[]> {
    if (listInFlight) return listInFlight;
    listInFlight = apiFetch<unknown>('/api/v1/public/sales', { cache: 'no-store' })
      .then((raw) => (Array.isArray(raw) ? (raw as Sale[]).filter((s) => s && s.slug && s.name) : []))
      .finally(() => { listInFlight = null; });
    return listInFlight;
  },

  /** GET /public/sales/{slug} — 404 when there is no such current or upcoming sale. */
  getPublicSaleBySlug(slug: string, signal?: AbortSignal) {
    return apiFetch<Sale>(`/api/v1/public/sales/${encodeURIComponent(slug)}`, { cache: 'no-store', signal });
  },
};
