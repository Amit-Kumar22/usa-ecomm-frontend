import { apiFetch } from '../lib/api';
import type { CheckoutPreview, CheckoutPreviewRequest, CreateOrderRequest, GiftChoice, GiftOptions, Order } from '../types/checkout.types';

/**
 * Sends redeemPoints only as a whole number above 0 and useStoreCredit only when true,
 * so a checkout without rewards sends the same body as before.
 */
function withRewards<T extends { redeemPoints?: number; useStoreCredit?: boolean }>(data: T): T {
  const { redeemPoints, useStoreCredit, ...rest } = data;
  const points = typeof redeemPoints === 'number' && Number.isFinite(redeemPoints) ? Math.floor(redeemPoints) : 0;
  return {
    ...rest,
    ...(points > 0 ? { redeemPoints: points } : {}),
    ...(useStoreCredit === true ? { useStoreCredit: true } : {}),
  } as T;
}

/** The gift field to send, or undefined for an order that is not a gift. The message is optional. */
export function giftRequest({ isGift, message, wrap }: GiftChoice): GiftOptions | undefined {
  if (!isGift) return undefined;
  const text = message.trim();
  return { ...(text ? { message: text } : {}), wrap };
}

/** True when a 400 names the gift details as the problem. */
export function isGiftError(error: unknown): boolean {
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  const fields = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  return Array.isArray(fields) && fields.some((entry: { field?: unknown } | null) => (
    typeof entry?.field === 'string' && /^gift(\.|$)/.test(entry.field)
  ));
}

/** The problem+json errorCode (e.g. CHECKOUT_TOTAL_CHANGED, COUPON_NOT_APPLICABLE), if any. */
export function checkoutErrorCode(error: unknown): string | undefined {
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  return typeof code === 'string' ? code : undefined;
}

export function checkoutErrorStatus(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

export const checkoutService = {
  /** Prices the cart. Changes nothing and holds no stock. */
  preview: (data: CheckoutPreviewRequest, token?: string | null) =>
    apiFetch<CheckoutPreview>(
      '/api/v1/checkout/preview',
      { method: 'POST', body: JSON.stringify(withRewards(data)) },
      token ?? undefined,
    ),

  /**
   * Creates the order as PENDING_PAYMENT, holds stock until payment.expiresAt and empties
   * the cart. Repeating the same body with the same Idempotency-Key returns the same order.
   */
  placeOrder: (data: CreateOrderRequest, idempotencyKey: string, token?: string | null) =>
    apiFetch<Order>(
      '/api/v1/orders',
      {
        method: 'POST',
        body: JSON.stringify(withRewards(data)),
        headers: { 'Idempotency-Key': idempotencyKey },
      },
      token ?? undefined,
    ),
};
