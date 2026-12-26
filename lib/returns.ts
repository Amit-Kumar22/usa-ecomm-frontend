import type { Money } from '../types/category.types';
import type { OrderItem } from '../types/order.types';
import type { ReturnEligibility, ReturnEligibilityItem, ReturnReason, ReturnRequestRecord, ReturnSettings } from '../types/return.types';
import { errorStatus } from './issues';

/** Request limits from Swagger (CreateReturnRequest, ReturnShippedRequest). */
export const RETURN_LIMITS = { commentMax: 1000, carrierMax: 60, trackingMax: 80, linesMax: 50, qtyMax: 99 } as const;

export const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
  { value: 'CHANGED_MIND', label: 'Changed my mind' },
  { value: 'DOES_NOT_FIT', label: 'Does not fit' },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as described' },
  { value: 'QUALITY', label: 'Quality problem' },
  { value: 'OTHER', label: 'Other' },
];

export const RETURN_STATUS: Record<string, { label: string; hint: string; tone: string }> = {
  REQUESTED: { label: 'Requested', hint: 'We are reviewing your request.', tone: 'saffron' },
  APPROVED: { label: 'Approved', hint: 'Please send the items back, then tell us they are on their way.', tone: 'blue' },
  SHIPPED_BACK: { label: 'Sent back', hint: 'We will check the items when they arrive.', tone: 'blue' },
  RECEIVED: { label: 'Received', hint: 'Your refund is being prepared.', tone: 'blue' },
  REFUNDED: { label: 'Refunded', hint: 'Your refund has been processed.', tone: 'green' },
  REJECTED: { label: 'Rejected', hint: 'This return was not accepted.', tone: 'red' },
  CANCELLED: { label: 'Cancelled', hint: 'This return request was cancelled.', tone: 'gray' },
};

export const CANCEL_CONFIRM_TEXT = 'Are you sure you want to cancel this return request?';
export const CANCEL_TOO_LATE_TEXT = 'You can no longer cancel this return because the items have already entered the return process.';

export function returnStatusInfo(status?: string | null) {
  const key = String(status || '').toUpperCase();
  return RETURN_STATUS[key] ?? { label: key ? key.replace(/_/g, ' ').toLowerCase() : 'Unknown', hint: '', tone: 'gray' };
}

export function reasonLabel(value?: string | null): string {
  return RETURN_REASONS.find((reason) => reason.value === value)?.label || (value ? value.replace(/_/g, ' ').toLowerCase() : '');
}

export function refundMethodLabel(value?: string | null): string {
  if (!value) return '';
  return String(value).toUpperCase() === 'STORE_CREDIT' ? 'Store credit' : 'Original payment (PayPal)';
}

/** Short form of a return id for display ("RT-E099A242"). */
export function shortReturnId(returnId: string): string {
  return `RT-${returnId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

/** Cancel is possible before the items are sent back (the API still decides; 409 when too late). */
export function canCancelReturn(record: Pick<ReturnRequestRecord, 'status' | 'customerShippedAt'>): boolean {
  const status = String(record.status || '').toUpperCase();
  return (status === 'REQUESTED' || status === 'APPROVED') && !record.customerShippedAt;
}

/** "I've shipped the items" is for approved returns only (409 otherwise). */
export function canMarkReturnShipped(record: Pick<ReturnRequestRecord, 'status'>): boolean {
  return String(record.status || '').toUpperCase() === 'APPROVED';
}

/** Customer-facing message for a returns API error, by status; the API's detail wins where it helps. */
export function returnErrorMessage(error: unknown, fallback: string, action: 'load' | 'create' | 'cancel' | 'shipped' | 'label' = 'load'): string {
  const status = errorStatus(error);
  const detail = error instanceof Error ? error.message.trim() : '';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) {
    if (action === 'label') return 'The return label is not ready yet. We’ll email you when it is.';
    return 'This order or return is not available to your account.';
  }
  if (status === 409) {
    if (action === 'cancel') return CANCEL_TOO_LATE_TEXT;
    if (action === 'shipped') return 'This return is not approved yet, so it can’t be marked as shipped. The latest status is shown.';
    return detail || 'This return has already moved on. The latest status is shown.';
  }
  if (status === 400) return detail || 'Please check the items and quantities and try again.';
  if (status === 422) return detail || 'Returns are not available for this order.';
  if (status !== undefined && status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return detail || fallback;
}

export function formatReturnDate(value?: string | null, withTime = false): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

function moneyMinor(money?: Money | null): number | null {
  if (!money) return null;
  if (typeof money.amountMinor === 'number' && Number.isFinite(money.amountMinor)) return money.amountMinor;
  const n = Number(money.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function hasAmount(money?: Money | null): money is Money {
  const minor = moneyMinor(money);
  return minor !== null && minor > 0;
}

export function moneyFromMinor(minor: number, currency: string): Money {
  return { amount: (minor / 100).toFixed(2), amountMinor: minor, currency } as Money;
}

/** The return shipping fee taken from the refund: only when the customer pays it and it is above zero. */
export function chargedShippingFee(rules?: ReturnSettings | null): Money | null {
  return rules?.customerPaysReturnShipping === true && hasAmount(rules.returnShippingFee) ? rules.returnShippingFee : null;
}

/** The fee sentence shown before submitting, from the actual rules. */
export function returnFeeMessage(rules: ReturnSettings | null | undefined, format: (money: Money) => string): string {
  const shipping = chargedShippingFee(rules);
  const restock = Number(rules?.restockingFeePercent) || 0;
  if (shipping && restock > 0) return `Return shipping ${format(shipping)} and restocking fee ${restock}% will be deducted from your refund.`;
  if (shipping) return `Return shipping ${format(shipping)} will be deducted from your refund.`;
  if (restock > 0) return `A restocking fee of ${restock}% will be deducted from your refund. Return shipping is free.`;
  return 'Return shipping is free and no restocking fee applies.';
}

/** Per-unit value of an order line after its discounts (netAmount / quantity), else its unit price. */
export function unitValueMinor(item?: OrderItem | null): number | null {
  if (!item) return null;
  const qty = Number(item.quantity);
  const net = moneyMinor(item.netAmount);
  if (net !== null && Number.isInteger(qty) && qty > 0) return Math.round(net / qty);
  return moneyMinor(item.unitPrice);
}

/**
 * Estimated refund for the chosen units: value - restocking% - charged return shipping, never below 0.
 * null when a price is missing. The store confirms the final figure (it includes sales tax).
 */
export function estimateRefund(
  lines: Array<{ item?: OrderItem | null; quantity: number }>,
  rules: ReturnSettings | null | undefined,
): { value: Money; restocking: Money; shipping: Money | null; refund: Money } | null {
  if (lines.length === 0) return null;
  let value = 0;
  let currency = '';
  for (const line of lines) {
    const unit = unitValueMinor(line.item);
    if (unit === null) return null;
    value += unit * line.quantity;
    currency = currency || line.item?.netAmount?.currency || line.item?.unitPrice?.currency || 'USD';
  }
  const restockPct = Number(rules?.restockingFeePercent) || 0;
  const restocking = Math.round((value * restockPct) / 100);
  const shippingFee = chargedShippingFee(rules);
  const shipping = shippingFee ? moneyMinor(shippingFee) ?? 0 : 0;
  const refund = Math.max(0, value - restocking - shipping);
  return {
    value: moneyFromMinor(value, currency),
    restocking: moneyFromMinor(restocking, currency),
    shipping: shippingFee,
    refund: moneyFromMinor(refund, currency),
  };
}

/** Units that can still be returned on an eligibility line (maxQuantity when sent, else quantity). */
export function eligibleUnits(line: ReturnEligibilityItem): number {
  const raw = line.maxQuantity ?? line.quantity;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? Math.min(n, RETURN_LIMITS.qtyMax) : 0;
}

export function isEligible(eligibility?: ReturnEligibility | null): boolean {
  return eligibility?.eligible === true;
}

export type TrackerStep = { key: string; label: string; at?: string | null; state: 'done' | 'current' | 'upcoming' | 'stopped' };

const STEP_ORDER = ['REQUESTED', 'APPROVED', 'SHIPPED_BACK', 'RECEIVED', 'REFUNDED'] as const;

/**
 * Progress from the API's status and timestamps. A step is done only when the status has reached it
 * or its timestamp is set. Rejected or cancelled returns stop after the last confirmed step.
 */
export function returnTracker(record: ReturnRequestRecord): TrackerStep[] {
  const status = String(record.status || '').toUpperCase();
  const reached = STEP_ORDER.indexOf(status as typeof STEP_ORDER[number]);
  const times: Record<string, string | null | undefined> = {
    REQUESTED: record.createdAt,
    APPROVED: record.approvedAt,
    SHIPPED_BACK: record.customerShippedAt,
    RECEIVED: record.receivedAt,
    REFUNDED: record.refundedAt,
  };
  const labels: Record<string, string> = {
    REQUESTED: 'Return requested',
    APPROVED: 'Return approved',
    SHIPPED_BACK: 'Return shipped',
    RECEIVED: 'Return received',
    REFUNDED: 'Refund processed',
  };
  const stopped = status === 'REJECTED' || status === 'CANCELLED';
  let lastDone = -1;
  STEP_ORDER.forEach((key, i) => { if ((reached >= 0 && i <= reached) || times[key]) lastDone = Math.max(lastDone, i); });
  // Request always exists once there is a record.
  if (lastDone < 0) lastDone = 0;
  return STEP_ORDER.map((key, i) => {
    let state: TrackerStep['state'] = 'upcoming';
    if (i <= lastDone) state = 'done';
    else if (i === lastDone + 1) state = stopped ? 'stopped' : 'current';
    return { key, label: labels[key], at: times[key], state };
  });
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  try {
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function labelExtension(type: string): string {
  if (type.includes('png')) return 'png';
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg';
  if (type.includes('webp')) return 'webp';
  return 'pdf';
}

/** A label file is a PDF or image; anything else (e.g. an HTML error page) is not saved. */
export function isLabelFile(blob: Blob): boolean {
  if (!blob || blob.size === 0) return false;
  const type = (blob.type || '').toLowerCase();
  return !type || type.includes('pdf') || type.startsWith('image/') || type === 'application/octet-stream';
}

export function returnLabelFilename(returnId: string, blob: Blob): string {
  return `return-label-${returnId.replace(/[^A-Za-z0-9_-]/g, '-')}.${labelExtension((blob.type || '').toLowerCase())}`;
}
