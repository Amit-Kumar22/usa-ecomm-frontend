import { apiFetch } from '../../lib/api';
import type { InventoryBatch, PageResponse } from '../../types/inventory.types';

export interface NearExpiryQuery {
  days?: number;
  page?: number;
  size?: number;
}

export const nearExpiryService = {
  list: (params: NearExpiryQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.days !== undefined) qs.set('days', String(params.days));
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 50));
    return apiFetch<PageResponse<InventoryBatch>>(
      `/api/v1/admin/inventory/near-expiry?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },
};
