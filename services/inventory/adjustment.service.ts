import { apiFetch } from '../../lib/api';
import type { InventoryAdjustment, PageResponse, AdjustmentDecisionRequest } from '../../types/inventory.types';

export interface AdjustmentQuery {
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
}

const inFlightLists = new Map<string, Promise<PageResponse<InventoryAdjustment>>>();

export const adjustmentService = {
  list: (params: AdjustmentQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 20));
    qs.set('sort', params.sort || 'createdAt,desc');
    const path = `/api/v1/admin/inventory/adjustments?${qs.toString()}`;
    const key = `${token ?? ''}\u0000${path}`;
    const existing = inFlightLists.get(key);
    if (existing) return existing;

    const request = apiFetch<PageResponse<InventoryAdjustment>>(path, {}, token ?? undefined);
    inFlightLists.set(key, request);
    void request.then(
      () => { if (inFlightLists.get(key) === request) inFlightLists.delete(key); },
      () => { if (inFlightLists.get(key) === request) inFlightLists.delete(key); },
    );
    return request;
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
