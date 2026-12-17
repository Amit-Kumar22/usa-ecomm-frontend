import { apiFetch } from '../../lib/api';
import type { InventoryBatch, PageResponse } from '../../types/inventory.types';

export interface NearExpiryQuery {
  /** 1–365. Leave undefined to use the server's configured window. */
  days?: number;
  page?: number;
  size?: number;
}

export const nearExpiryService = {
  list: (params: NearExpiryQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.days !== undefined && Number.isFinite(params.days)) qs.set('days', String(params.days));
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(Math.min(params.size ?? 50, 100))); // API maximum is 100
    return apiFetch<PageResponse<InventoryBatch>>(
      `/api/v1/admin/inventory/near-expiry?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },
};
