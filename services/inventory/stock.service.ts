import { apiFetch, buildUrl } from '../../lib/api';
import type { InventoryStockItem, PageResponse, ThresholdRequest } from '../../types/inventory.types';

export interface StockQuery {
  q?: string;
  lowStock?: boolean;
  page?: number;
  size?: number;
}

export const stockService = {
  list: (params: StockQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    // The inventory API accepts a maximum page size of 100. Keep this guard
    // at the service boundary so every caller is protected from bad values.
    const page = Math.max(0, Math.floor(params.page ?? 0));
    const size = Math.min(100, Math.max(1, Math.floor(params.size ?? 10)));
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.lowStock !== undefined) qs.set('lowStock', String(params.lowStock));
    qs.set('page', String(page));
    qs.set('size', String(size));
    return apiFetch<PageResponse<InventoryStockItem>>(
      `/api/v1/admin/inventory/stock?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },

  updateThreshold: (variantId: string, data: ThresholdRequest, token?: string | null) =>
    apiFetch<InventoryStockItem>(
      `/api/v1/admin/inventory/variants/${variantId}/threshold`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  exportStock: async (token?: string | null) => {
    const res = await fetch(buildUrl('/api/v1/admin/inventory/stock/export'), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'omit',
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    return res.blob();
  },
};
