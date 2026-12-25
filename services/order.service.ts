import { apiFetch, apiFetchBlob } from '../lib/api';
import type {
  CancelOrderRequest,
  OrderDetailsResponse,
  OrderListResponse,
  PreorderHold,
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

function isPreorderHold(value: unknown): value is PreorderHold {
  return isRecord(value) && typeof value.variantId === 'string';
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

  /** Returns the cancelled order (OrderDetail), or null when the response is not one. Repeating it does nothing. */
  async cancelOrder(orderId: string, reason: string, token?: string | null): Promise<OrderDetailsResponse | null> {
    const request: CancelOrderRequest = { reason };
    const raw = await apiFetch<unknown>(
      `${ordersPath}/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST', body: JSON.stringify(request) },
      token,
    );
    const result = responseData(raw);
    return isOrderDetailsResponse(result) ? result : null;
  },

  /**
   * B6: the signed-in customer's pre-ordered units, newest first (GET /api/v1/me/preorders).
   * CONFIRMED: paid, waiting for stock; ALLOCATED: being prepared; ACTIVE: not paid yet.
   */
  async getMyPreorders(token?: string | null): Promise<PreorderHold[]> {
    const raw = await apiFetch<unknown>('/api/v1/me/preorders', { cache: 'no-store' }, token);
    const result = responseData(raw);
    return Array.isArray(result) ? result.filter(isPreorderHold) : [];
  },

  downloadOrderInvoice(orderId: string, token?: string | null) {
    return apiFetchBlob(
      `${ordersPath}/${encodeURIComponent(orderId)}/invoice`,
      { headers: { Accept: 'application/pdf' }, cache: 'no-store' },
      token,
    );
  },
};
