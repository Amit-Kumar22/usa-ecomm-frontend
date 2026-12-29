import type { Money } from '../types/category.types';

export function formatOrderMoney(money?: Money | null): string {
  if (!money) return '—';
  const amount = Number(money.amount);
  if (!Number.isFinite(amount)) return '—';

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: money.currency,
    }).format(amount);
  } catch {
    return `${money.currency} ${money.amount}`;
  }
}

export function formatOrderDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function humanizeOrderStatus(value?: string | null): string {
  if (!value) return 'Unknown';
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function orderStatusTone(value?: string | null): string {
  const status = (value || '').toUpperCase();
  if (['PAID', 'DELIVERED'].includes(status)) return 'green';
  if (status === 'REFUNDED') return 'blue';
  if (['CANCELLED', 'EXPIRED', 'DELIVERY_FAILED', 'RETURNED_TO_ORIGIN'].includes(status)) return 'red';
  if (['PENDING_PAYMENT', 'PAYMENT_PENDING_REVIEW', 'ON_HOLD'].includes(status)) return 'saffron';
  if (['PROCESSING', 'PACKED', 'SHIPPED', 'IN_TRANSIT', 'CUSTOMS_CLEARANCE', 'OUT_FOR_DELIVERY'].includes(status)) {
    return 'blue';
  }
  return '';
}

export const ORDER_VERIFICATION_LABEL = 'Order Verification in Progress';
export const ORDER_VERIFICATION_MESSAGE = 'Your order is being verified. Don’t worry, we’ll update you as soon as it’s ready for shipment.';

/** ON_HOLD: customers see it as a verification step, never by its internal name. */
export function isOrderVerifying(value?: string | null): boolean {
  return (value || '').toUpperCase() === 'ON_HOLD';
}

/** Order status wording for customer pages; the warehouse keeps humanizeOrderStatus. */
export function customerOrderStatusLabel(value?: string | null): string {
  return isOrderVerifying(value) ? ORDER_VERIFICATION_LABEL : humanizeOrderStatus(value);
}

export function customerOrderStatusTone(value?: string | null): string {
  return isOrderVerifying(value) ? 'gray' : orderStatusTone(value);
}

const PAID_STATUSES = new Set(['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']);
/** Orders in these states never went ahead, unless the payment status says money was received. */
const NOT_COMPLETED_STATUSES = new Set(['', 'PENDING_PAYMENT', 'PAYMENT_PENDING_REVIEW', 'EXPIRED', 'CANCELLED']);

/** True once an order was paid for, even if refunded later; an abandoned or expired checkout is not one. */
export function isSuccessfulOrder(order: { status?: string | null; paymentStatus?: string | null }): boolean {
  return PAID_STATUSES.has((order.paymentStatus || '').toUpperCase())
    || !NOT_COMPLETED_STATUSES.has((order.status || '').toUpperCase());
}

export function paymentStatusTone(value?: string | null): string {
  const status = (value || '').toUpperCase();
  if (status === 'PAID') return 'green';
  if (status === 'REFUNDED') return 'blue';
  if (status === 'UNPAID' || status === 'PENDING' || status === 'PARTIALLY_REFUNDED') return 'saffron';
  return '';
}

export function safeTrackingUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : null;
  } catch {
    return null;
  }
}
