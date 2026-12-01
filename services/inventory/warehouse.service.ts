import { apiFetch } from '../../lib/api';
import type { Warehouse, WarehouseRequest } from '../../types/inventory.types';

export const warehouseService = {
  list: (token?: string | null) =>
    apiFetch<Warehouse[]>('/api/v1/admin/inventory/warehouses', {}, token ?? undefined),

  create: (data: WarehouseRequest, token?: string | null) =>
    apiFetch<Warehouse>(
      '/api/v1/admin/inventory/warehouses',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (warehouseId: string, data: WarehouseRequest, token?: string | null) =>
    apiFetch<Warehouse>(
      `/api/v1/admin/inventory/warehouses/${warehouseId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),
};
