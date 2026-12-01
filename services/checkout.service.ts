import { apiFetch } from '../lib/api';
import type { CheckoutPreview, CheckoutPreviewRequest, CreateOrderRequest, Order } from '../types/checkout.types';

export const checkoutService = {
  preview: (data: CheckoutPreviewRequest, token?: string | null) =>
    apiFetch<CheckoutPreview>(
      '/api/v1/checkout/preview',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  placeOrder: (data: CreateOrderRequest, idempotencyKey: string, token?: string | null) =>
    apiFetch<Order>(
      '/api/v1/orders',
      {
        method: 'POST',
        body: JSON.stringify(data),
        headers: { 'Idempotency-Key': idempotencyKey },
      },
      token ?? undefined,
    ),
};
