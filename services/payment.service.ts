import { apiFetch } from '../lib/api';
import type { PaymentStatus, PayPalCreateResponse } from '../types/payment.types';

export const PENDING_PAYPAL_ORDER_STORAGE_KEY = 'pending-paypal-order-id';
export const PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY = 'pending-paypal-order-number';

export const paymentService = {
  getStatus: (orderId: string, token?: string | null) =>
    apiFetch<PaymentStatus>(`/api/v1/orders/${encodeURIComponent(orderId)}/payment-status`, {}, token ?? undefined),

  createPayPalOrder: (orderId: string, idempotencyKey: string, token?: string | null) =>
    apiFetch<PayPalCreateResponse>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/create`,
      {
        method: 'POST',
        body: JSON.stringify({ platform: 'WEB' }),
        headers: { 'Idempotency-Key': idempotencyKey },
      },
      token ?? undefined,
    ),

  /**
   * POST /orders/{orderId}/paypal/capture — call when PayPal sends the customer back with the
   * return link. The server verifies amount, currency and order with PayPal and is safe to repeat,
   * so a reload never captures twice. Success is decided only by the returned orderStatus (PAID).
   */
  capturePayPalOrder: (orderId: string, paypalOrderId: string, token?: string | null) =>
    apiFetch<PaymentStatus>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/capture`,
      { method: 'POST', body: JSON.stringify({ paypalOrderId }) },
      token ?? undefined,
    ),

  /** POST /orders/{orderId}/paypal/cancel — the customer cancelled in PayPal. Safe to repeat. */
  cancelPayPalOrder: (orderId: string, paypalOrderId: string, token?: string | null) =>
    apiFetch<PaymentStatus>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/cancel`,
      { method: 'POST', body: JSON.stringify({ paypalOrderId }) },
      token ?? undefined,
    ),
};
