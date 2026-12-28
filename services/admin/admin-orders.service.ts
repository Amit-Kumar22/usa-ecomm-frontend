import { apiFetch, apiFetchBlob } from '../../lib/api';
import type {
  AdminOrder,
  AdminOrderListResponse,
  AdminOrderSummary,
  OrderListQuery,
} from '../../types/admin-orders.types';

const BASE = '/api/v1/admin/orders';

function appendFilters(query: URLSearchParams, params: OrderListQuery): void {
  if (params.status) query.set('status', params.status);
  if (params.paymentStatus) query.set('paymentStatus', params.paymentStatus);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.customer?.trim()) query.set('customer', params.customer.trim());
  if (params.orderNumber?.trim()) query.set('orderNumber', params.orderNumber.trim());
  const country = params.country?.trim().toUpperCase();
  if (country) query.set('country', country);
  const state = params.state?.trim().toUpperCase();
  if (state) query.set('state', state);
  if (typeof params.flagged === 'boolean') query.set('flagged', String(params.flagged));
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Normalizes a raw AdminOrderSummary row into the shape used across the UI. */
export function normalizeOrderSummary(raw: any): AdminOrderSummary {
  const totalRaw = raw?.total ?? null;
  let amountMinor: number;
  if (typeof totalRaw?.amountMinor === 'number') {
    amountMinor = totalRaw.amountMinor;
  } else if (typeof raw?.totalMinor === 'number') {
    amountMinor = raw.totalMinor;
  } else {
    amountMinor = Math.round(toFiniteNumber(totalRaw?.amount ?? raw?.total, 0) * 100);
  }
  const currency = typeof totalRaw?.currency === 'string' && totalRaw.currency ? totalRaw.currency : 'USD';
  const amount = typeof totalRaw?.amount === 'string' && totalRaw.amount
    ? totalRaw.amount
    : (amountMinor / 100).toFixed(2);
  const reviewReason = raw?.reviewReason ?? null;
  return {
    publicId: String(raw?.publicId ?? ''),
    orderNumber: String(raw?.orderNumber ?? ''),
    customerId: raw?.customerId ?? null,
    customerName: raw?.customerName ?? null,
    customerEmail: raw?.customerEmail ?? null,
    status: String(raw?.status ?? ''),
    paymentStatus: raw?.paymentStatus ?? null,
    total: { amount, amountMinor, currency },
    totalMinor: amountMinor,
    createdAt: String(raw?.createdAt ?? ''),
    shipToState: raw?.shipToState ?? raw?.destinationState ?? null,
    destinationCountry: raw?.destinationCountry ?? null,
    reviewReason,
    riskScore: typeof raw?.riskScore === 'number' ? raw.riskScore : null,
    flagged: raw?.flagged === true || Boolean(reviewReason),
  };
}

function unwrapOrder(raw: any): AdminOrder {
  if (raw && typeof raw === 'object' && !('order' in raw)) {
    if (raw.data && typeof raw.data === 'object' && 'order' in raw.data) return raw.data as AdminOrder;
    if (raw.result && typeof raw.result === 'object' && 'order' in raw.result) return raw.result as AdminOrder;
  }
  return raw as AdminOrder;
}

function unwrapPage(raw: any): any {
  if (raw && typeof raw === 'object' && !('content' in raw)) {
    if (raw.data && typeof raw.data === 'object' && 'content' in raw.data) return raw.data;
    if (raw.result && typeof raw.result === 'object' && 'content' in raw.result) return raw.result;
  }
  return raw;
}

export const adminOrdersService = {
  async list(
    params: OrderListQuery = {},
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<AdminOrderListResponse> {
    const query = new URLSearchParams();
    appendFilters(query, params);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    const sort = params.sort?.length ? params.sort : ['createdAt,DESC'];
    sort.forEach((value) => query.append('sort', value));

    const raw = await apiFetch<any>(
      `${BASE}?${query.toString()}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    const pageRaw = unwrapPage(raw);
    const content = Array.isArray(pageRaw?.content) ? pageRaw.content.map(normalizeOrderSummary) : [];
    return {
      content,
      page: toFiniteNumber(pageRaw?.page, params.page ?? 0),
      size: toFiniteNumber(pageRaw?.size, params.size ?? 20),
      totalElements: toFiniteNumber(pageRaw?.totalElements, 0),
      totalPages: toFiniteNumber(pageRaw?.totalPages, 0),
    };
  },

  async getById(
    orderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async cancelOrder(orderId: string, reason: string, token?: string | null): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async holdOrder(orderId: string, reason: string, token?: string | null): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}/hold`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async resumeOrder(orderId: string, reason: string, token?: string | null): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}/resume`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async addOrderNote(orderId: string, note: string, token?: string | null): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}/notes`,
      { method: 'POST', body: JSON.stringify({ note }) },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async overrideOrderStatus(
    orderId: string,
    status: string,
    reason: string,
    token?: string | null,
  ): Promise<AdminOrder> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(orderId)}/status-override`,
      { method: 'POST', body: JSON.stringify({ status, reason }) },
      token ?? undefined,
    );
    return unwrapOrder(raw);
  },

  async exportOrders(params: OrderListQuery = {}, token?: string | null): Promise<Blob> {
    const query = new URLSearchParams();
    appendFilters(query, params);
    return apiFetchBlob(
      `${BASE}/export?${query.toString()}`,
      { cache: 'no-store' },
      token ?? undefined,
    );
  },
};

export type { AdminOrderListResponse, AdminOrderSummary, AdminOrder };
