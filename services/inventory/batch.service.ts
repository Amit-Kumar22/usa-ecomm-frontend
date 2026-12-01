import { apiFetch } from '../../lib/api';
import type { InventoryBatch, PageResponse } from '../../types/inventory.types';

export interface BatchQuery {
  sku?: string;
  qcStatus?: string;
  status?: string;
  expiringBefore?: string;
  warehouse?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export const batchService = {
  list: (params: BatchQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.sku?.trim()) qs.set('sku', params.sku.trim());
    if (params.qcStatus) qs.set('qcStatus', params.qcStatus);
    if (params.status) qs.set('status', params.status);
    if (params.expiringBefore) qs.set('expiringBefore', params.expiringBefore);
    if (params.warehouse) qs.set('warehouse', params.warehouse);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 10));
    if (params.sort) qs.set('sort', params.sort);
    return apiFetch<PageResponse<InventoryBatch>>(
      `/api/v1/admin/inventory/batches?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },
};
