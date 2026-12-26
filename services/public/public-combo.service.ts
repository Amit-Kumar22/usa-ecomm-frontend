import { apiFetch } from '../../lib/api';
import type { Combo } from '../../types/combo.types';

let listInFlight: Promise<Combo[]> | null = null;

function cleanList(raw: unknown): Combo[] {
  return Array.isArray(raw)
    ? (raw as Combo[]).filter((c) => c && typeof c.comboId === 'string' && c.name && Array.isArray(c.items))
    : [];
}

/** Admin-managed combo offers, as the store shows them (Swagger tag Combos, public). */
export const publicComboService = {
  /**
   * GET /public/combos — live combos with today's prices and stock (a plain array, the
   * backend's order). With a product slug, only combos that include that product.
   */
  getCombos(product?: string): Promise<Combo[]> {
    if (product) {
      return apiFetch<unknown>(`/api/v1/public/combos?product=${encodeURIComponent(product)}`, { cache: 'no-store' }).then(cleanList);
    }
    if (listInFlight) return listInFlight;
    listInFlight = apiFetch<unknown>('/api/v1/public/combos', { cache: 'no-store' })
      .then(cleanList)
      .finally(() => { listInFlight = null; });
    return listInFlight;
  },

  /** GET /public/combos/{slug} — 404 when unknown, ended or not available. */
  getComboBySlug(slug: string, signal?: AbortSignal) {
    return apiFetch<Combo>(`/api/v1/public/combos/${encodeURIComponent(slug)}`, { cache: 'no-store', signal });
  },
};
