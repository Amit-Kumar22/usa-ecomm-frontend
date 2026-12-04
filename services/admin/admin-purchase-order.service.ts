import { apiFetch } from '../../lib/api';
import {
  buildPurchaseOrderQuery,
  unwrapEntityPayload,
  unwrapPagePayload,
} from '../../lib/procurement';
import type {
  PurchaseOrder,
  PurchaseOrderListQuery,
  PurchaseOrderPage,
  PurchaseOrderRequest,
} from '../../types/procurement.types';

const BASE = '/api/v1/admin/procurement/purchase-orders';

export const adminPurchaseOrderService = {
  async list(
    params: PurchaseOrderListQuery = {},
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<PurchaseOrderPage> {
    const query = buildPurchaseOrderQuery(params);
    const raw = await apiFetch<unknown>(
      `${BASE}?${query}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapPagePayload<PurchaseOrder>(raw);
  },

  async get(purchaseOrderId: string, token?: string | null, signal?: AbortSignal): Promise<PurchaseOrder> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(purchaseOrderId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapEntityPayload<PurchaseOrder>(raw);
  },

  async create(data: PurchaseOrderRequest, token?: string | null): Promise<PurchaseOrder> {
    const raw = await apiFetch<unknown>(
      BASE,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapEntityPayload<PurchaseOrder>(raw);
  },

  async update(
    purchaseOrderId: string,
    data: PurchaseOrderRequest,
    token?: string | null,
  ): Promise<PurchaseOrder> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(purchaseOrderId)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapEntityPayload<PurchaseOrder>(raw);
  },

  async send(purchaseOrderId: string, token?: string | null): Promise<PurchaseOrder> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(purchaseOrderId)}/send`,
      { method: 'POST' },
      token ?? undefined,
    );
    return unwrapEntityPayload<PurchaseOrder>(raw);
  },

  async cancel(
    purchaseOrderId: string,
    reason: string,
    token?: string | null,
  ): Promise<PurchaseOrder> {
    const raw = await apiFetch<unknown>(
      `${BASE}/${encodeURIComponent(purchaseOrderId)}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      token ?? undefined,
    );
    return unwrapEntityPayload<PurchaseOrder>(raw);
  },
};
