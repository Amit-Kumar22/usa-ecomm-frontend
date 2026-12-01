import { apiFetch } from '../lib/api';
import type { PaymentStatus } from '../types/payment.types';

export const paymentService = {
  getStatus: (orderId: string, token?: string | null) =>
    apiFetch<PaymentStatus>(`/api/v1/orders/${encodeURIComponent(orderId)}/payment-status`, {}, token ?? undefined),

  createPayPal: (orderId: string, idempotencyKey: string, token?: string | null) =>
    apiFetch<{ paypalOrderId?: string; approveUrl?: string; status?: string }>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/create`,
      {
        method: 'POST',
        body: JSON.stringify({ platform: 'WEB' }),
        headers: { 'Idempotency-Key': idempotencyKey },
      },
      token ?? undefined,
    ),

  capturePayPal: (orderId: string, paypalOrderId: string, token?: string | null) =>
    apiFetch<any>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/capture`,
      { method: 'POST', body: JSON.stringify({ paypalOrderId }) },
      token ?? undefined,
    ),

  cancelPayPal: (orderId: string, paypalOrderId: string, token?: string | null) =>
    apiFetch<any>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/paypal/cancel`,
      { method: 'POST', body: JSON.stringify({ paypalOrderId }) },
      token ?? undefined,
    ),
};
