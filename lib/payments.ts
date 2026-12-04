import type { Money } from '../types/category.types';
import type { AdminPayment } from '../types/payment.types';

export type BadgeTone = 'green' | 'saffron' | 'red' | 'blue' | 'gray';

export function humanizeStatus(value?: string | null): string {
  if (!value) return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatMoney(m?: Money | null): string {
  if (!m) return '—';
  const currency = (m.currency || 'USD').toUpperCase();
  const raw = m.amount ?? (typeof m.amountMinor === 'number' ? (m.amountMinor / 100).toFixed(2) : '');
  if (raw === '' || raw === null || raw === undefined) return '—';
  const num = Number(raw);
  if (!Number.isFinite(num)) return `${currency} ${raw}`;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function moneyMinor(m?: Money | null): number {
  if (!m) return 0;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const num = Number(m.amount);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

export function remainingRefundableMinor(payment: AdminPayment): number {
  const captured = moneyMinor(payment.capturedAmount ?? payment.amount);
  const refunded = moneyMinor(payment.refundedAmount);
  return Math.max(0, captured - refunded);
}

export interface RefundEligibility {
  eligible: boolean;
  reason: string;
  remainingMinor: number;
}

export function getRefundEligibility(payment: AdminPayment): RefundEligibility {
  const remainingMinor = remainingRefundableMinor(payment);
  const refunds = Array.isArray(payment.refunds) ? payment.refunds : [];

  if (payment.status === 'PENDING') {
    return {
      eligible: false,
      remainingMinor,
      reason: 'This payment is pending. Refunds become available once the payment is captured.',
    };
  }

  if (refunds.some((r) => r.status === 'PENDING')) {
    return {
      eligible: false,
      remainingMinor,
      reason: 'A refund is pending confirmation from PayPal. Wait for it to complete before submitting another.',
    };
  }

  if (payment.status !== 'CAPTURED' && payment.status !== 'PARTIALLY_REFUNDED') {
    return {
      eligible: false,
      remainingMinor,
      reason: `Refunds are not available for a ${humanizeStatus(payment.status).toLowerCase()} payment.`,
    };
  }

  if (remainingMinor <= 0) {
    return {
      eligible: false,
      remainingMinor,
      reason: 'No refundable balance remains for this payment.',
    };
  }

  return { eligible: true, remainingMinor, reason: '' };
}

export function paymentStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'CAPTURED':
      return 'green';
    case 'PARTIALLY_REFUNDED':
    case 'PENDING':
      return 'saffron';
    case 'REFUNDED':
    case 'APPROVED':
    case 'CREATED':
      return 'blue';
    case 'FAILED':
    case 'CANCELLED':
      return 'red';
    default:
      return 'gray';
  }
}

export function orderPaymentStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'PAID':
      return 'green';
    case 'PENDING':
    case 'PARTIALLY_REFUNDED':
      return 'saffron';
    case 'REFUNDED':
      return 'blue';
    default:
      return 'gray';
  }
}

export function orderStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'DELIVERED':
      return 'green';
    case 'PENDING_PAYMENT':
    case 'PAYMENT_PENDING_REVIEW':
      return 'saffron';
    case 'PAID':
    case 'PROCESSING':
    case 'PACKED':
    case 'SHIPPED':
    case 'IN_TRANSIT':
    case 'CUSTOMS_CLEARANCE':
    case 'OUT_FOR_DELIVERY':
    case 'REFUNDED':
      return 'blue';
    case 'CANCELLED':
    case 'EXPIRED':
    case 'DELIVERY_FAILED':
    case 'RETURNED_TO_ORIGIN':
    case 'ON_HOLD':
      return 'red';
    default:
      return 'gray';
  }
}

export function refundStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'COMPLETED':
      return 'green';
    case 'PENDING':
      return 'saffron';
    case 'FAILED':
      return 'red';
    case 'CANCELLED':
      return 'gray';
    default:
      return 'gray';
  }
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' });
}

export function toIsoStart(date: string): string | undefined {
  if (!date) return undefined;
  const d = new Date(`${date}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function toIsoEnd(date: string): string | undefined {
  if (!date) return undefined;
  const d = new Date(`${date}T23:59:59.999Z`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function newIdempotencyKey(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Secure UUID generation is not available in this browser.');
}

export function shortId(value?: string | null, length = 10): string {
  if (!value) return '—';
  return value.length > length ? `${value.slice(0, length)}…` : value;
}
