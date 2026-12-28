import type { Money } from '../types/category.types';
import type { CheckoutPreview, CheckoutRewards } from '../types/checkout.types';

/** PayPal, the store's only payment method, must be left with at least this much to charge. */
export const PAYPAL_MIN_MINOR = 100;
export const PAYPAL_MIN_MESSAGE = 'At least $1.00 must remain payable through PayPal.';

export function moneyMinor(m?: Money | null): number {
  if (!m) return 0;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const n = Math.round(Number(m.amount) * 100);
  return Number.isFinite(n) ? n : 0;
}

/** True for any non-zero amount, whatever sign the API uses for discounts. */
export const positiveMoney = (m?: Money | null) => Math.abs(moneyMinor(m)) > 0;

/** Slider limits from the preview, or null when points cannot be used on this order. */
export function pointsRange(rewards?: CheckoutRewards | null): { min: number; max: number } | null {
  const max = rewards?.maxRedeemablePoints ?? 0;
  const min = rewards?.minRedeemPoints ?? 0;
  if (!rewards?.pointsEnabled || max <= 0 || max < min) return null;
  return { min: Math.max(1, min), max };
}

/** Points or store credit have taken the PayPal amount below its minimum. */
export function belowPayPalMinimum(preview?: CheckoutPreview | null): boolean {
  const pricing = preview?.pricing;
  if (!pricing?.total) return false;
  const usesRewards = positiveMoney(pricing.pointsDiscount) || positiveMoney(pricing.storeCredit);
  return usesRewards && moneyMinor(pricing.total) < PAYPAL_MIN_MINOR;
}
