import { apiFetch, buildUrl } from '../../lib/api';
import type { InventoryMovement, PageResponse } from '../../types/inventory.types';

export interface MovementQuery {
  sku?: string;
  batchId?: string;
  type?: string;
  referenceType?: string;
  referenceId?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export const movementService = {
  list: (params: MovementQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.sku?.trim()) qs.set('sku', params.sku.trim());
    if (params.batchId?.trim()) qs.set('batchId', params.batchId.trim());
    if (params.type) qs.set('type', params.type);
    if (params.referenceType) qs.set('referenceType', params.referenceType);
    if (params.referenceId?.trim()) qs.set('referenceId', params.referenceId.trim());
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 10));
    if (params.sort) qs.set('sort', params.sort);
    return apiFetch<PageResponse<InventoryMovement>>(
      `/api/v1/admin/inventory/movements?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },

  exportMovements: async (params: MovementQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.sku?.trim()) qs.set('sku', params.sku.trim());
    if (params.batchId?.trim()) qs.set('batchId', params.batchId.trim());
    if (params.type) qs.set('type', params.type);
    if (params.referenceType) qs.set('referenceType', params.referenceType);
    if (params.referenceId?.trim()) qs.set('referenceId', params.referenceId.trim());
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const res = await fetch(buildUrl(`/api/v1/admin/inventory/movements/export?${qs.toString()}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'omit',
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    return res.blob();
  },
};
