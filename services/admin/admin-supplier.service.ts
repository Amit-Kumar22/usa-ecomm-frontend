import { apiFetch } from '../../lib/api';
import {
  buildSupplierQuery,
  unwrapEntityPayload,
  unwrapPagePayload,
} from '../../lib/procurement';
import type {
  Supplier,
  SupplierListQuery,
  SupplierPage,
  SupplierRequest,
} from '../../types/procurement.types';

const BASE = '/api/v1/admin/procurement/suppliers';

export const adminSupplierService = {
  async list(
    params: SupplierListQuery = {},
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<SupplierPage> {
    const query = buildSupplierQuery(params);
    const raw = await apiFetch<unknown>(
      `${BASE}?${query}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapPagePayload<Supplier>(raw);
  },

  async get(supplierId: string, token?: string | null, signal?: AbortSignal): Promise<Supplier> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(supplierId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapEntityPayload<Supplier>(raw);
  },

  async create(data: SupplierRequest, token?: string | null): Promise<Supplier> {
    const raw = await apiFetch<unknown>(
      BASE,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapEntityPayload<Supplier>(raw);
  },

  async update(supplierId: string, data: SupplierRequest, token?: string | null): Promise<Supplier> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(supplierId)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapEntityPayload<Supplier>(raw);
  },

  async remove(supplierId: string, token?: string | null): Promise<void> {
    await apiFetch<void>(
      `${BASE}/${encodeURIComponent(supplierId)}`,
      { method: 'DELETE' },
      token ?? undefined,
    );
  },
};
