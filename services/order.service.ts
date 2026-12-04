import { apiFetch, apiFetchBlob } from '../lib/api';
import type {
  CancelOrderRequest,
  OrderDetailsResponse,
  OrderListResponse,
} from '../types/order.types';

const ordersPath = '/api/v1/orders';
export const ORDER_LIST_REFRESH_EVENT = 'orders:list-refresh';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function responseData(value: unknown): unknown {
  return isRecord(value) && 'data' in value ? value.data : value;
}

function isOrderListResponse(value: unknown): value is OrderListResponse {
  if (!isRecord(value)) return false;
  return Array.isArray(value.content)
    && typeof value.page === 'number'
    && typeof value.size === 'number'
    && typeof value.totalElements === 'number'
    && typeof value.totalPages === 'number';
}

function isOrderDetailsResponse(value: unknown): value is OrderDetailsResponse {
  return isRecord(value)
    && isRecord(value.order)
    && typeof value.order.publicId === 'string';
}

export const orderService = {
  async getOrders(page = 0, size = 20, token?: string | null) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    const raw = await apiFetch<unknown>(
      `${ordersPath}?${params.toString()}`,
      { cache: 'no-store' },
      token,
    );
    const result = responseData(raw);
    if (!isOrderListResponse(result)) {
      throw new Error('The orders service returned an invalid list response.');
    }
    return result;
  },

  async getOrderDetails(orderId: string, token?: string | null) {
    const raw = await apiFetch<unknown>(
      `${ordersPath}/${encodeURIComponent(orderId)}`,
      { cache: 'no-store' },
      token,
    );
    const result = responseData(raw);
    if (!isOrderDetailsResponse(result)) {
      throw new Error('The order service returned an invalid details response.');
    }
    return result;
  },

  cancelOrder(orderId: string, reason: string, token?: string | null) {
    const request: CancelOrderRequest = { reason };
    return apiFetch<unknown>(
      `${ordersPath}/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST', body: JSON.stringify(request) },
      token,
    );
  },

  downloadOrderInvoice(orderId: string, token?: string | null) {
    return apiFetchBlob(
      `${ordersPath}/${encodeURIComponent(orderId)}/invoice`,
      { headers: { Accept: 'application/pdf' }, cache: 'no-store' },
      token,
    );
  },
};
