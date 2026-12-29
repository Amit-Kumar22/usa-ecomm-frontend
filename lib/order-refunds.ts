import { moneyMinorUnits } from './currency';
import { hasAmount, moneyFromMinor } from './returns';
import type { Money } from '../types/category.types';
import type { Order } from '../types/order.types';
import type { ReturnRequestRecord } from '../types/return.types';

export interface OrderRefund {
  kind: 'full' | 'partial';
  /** Null when the customer API does not say how much was refunded. */
  amount: Money | null;
}

/**
 * What was refunded on an order, or null when nothing was. The order itself only has a refund
 * status, which changes once a refund completes, so pending and failed refunds never count.
 *
 * full: the whole charge (pricing.total) was refunded.
 * partial: the sum of this order's refunded returns. Refunds made without a return have no amount
 * in the customer API, so this can be less than the real total and must be labelled as returns.
 * Store credit is left out: it is not a refund of the payment.
 */
export function orderRefund(order: Order, returns: ReturnRequestRecord[]): OrderRefund | null {
  const status = (order.paymentStatus || '').toUpperCase();
  const total = hasAmount(order.pricing?.total) ? order.pricing.total : null;
  if (status === 'REFUNDED') return { kind: 'full', amount: total };
  if (status !== 'PARTIALLY_REFUNDED') return null;

  const refunds = returns
    .filter((entry) => entry.status === 'REFUNDED' && entry.refundMethod !== 'STORE_CREDIT')
    .map((entry) => entry.refunded)
    .filter(hasAmount);
  const currency = refunds[0]?.currency;
  const minor = refunds.reduce((sum, money) => sum + (moneyMinorUnits(money) ?? 0), 0);
  const usable = refunds.length > 0
    && refunds.every((money) => money.currency === currency)
    // A partial refund is always below what was charged.
    && (!total || minor < (moneyMinorUnits(total) ?? 0));
  return { kind: 'partial', amount: usable ? moneyFromMinor(minor, currency) : null };
}
