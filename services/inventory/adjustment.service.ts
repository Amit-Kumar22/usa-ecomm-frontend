import { apiFetch } from '../../lib/api';
import type { InventoryAdjustment, PageResponse, AdjustmentDecisionRequest } from '../../types/inventory.types';

export interface AdjustmentQuery {
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export const adjustmentService = {
  list: (params: AdjustmentQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 10));
    qs.set('sort', params.sort || 'createdAt,DESC');
    return apiFetch<PageResponse<InventoryAdjustment>>(
      `/api/v1/admin/inventory/adjustments?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },

  approve: (adjustmentId: string, data: AdjustmentDecisionRequest, token?: string | null) =>
    apiFetch<InventoryAdjustment>(
      `/api/v1/admin/inventory/adjustments/${adjustmentId}/approve`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  reject: (adjustmentId: string, data: AdjustmentDecisionRequest, token?: string | null) =>
    apiFetch<InventoryAdjustment>(
      `/api/v1/admin/inventory/adjustments/${adjustmentId}/reject`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),
};
