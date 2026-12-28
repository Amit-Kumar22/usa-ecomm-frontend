import type { Money } from '../types/category.types';
import type { AdminBadgeTone } from '../types/admin-orders.types';
import type {
  AdminOrderStatus,
  OrderFilterValues,
  OrderListQuery,
} from '../types/admin-orders.types';
import { normalizeRole } from './authHelpers';
import {
  formatDateShort,
  formatDateTime,
  formatMoney,
  humanizeStatus,
  orderPaymentStatusTone,
  orderStatusTone,
  shortId,
  toIsoEnd,
  toIsoStart,
  type BadgeTone,
} from './payments';

export { formatDateShort, formatDateTime, formatMoney, humanizeStatus, shortId, toIsoEnd, toIsoStart };
export type { BadgeTone };

export const EMPTY_ORDER_FILTERS: OrderFilterValues = {
  status: '',
  paymentStatus: '',
  from: '',
  to: '',
  customer: '',
  orderNumber: '',
  country: '',
  state: '',
  flagged: '',
};

export const ORDER_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
  { value: 'PAYMENT_PENDING_REVIEW', label: 'Payment Pending Review' },
  { value: 'PAID', label: 'Paid' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'CUSTOMS_CLEARANCE', label: 'Customs Clearance' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'DELIVERY_FAILED', label: 'Delivery Failed' },
  { value: 'RETURNED_TO_ORIGIN', label: 'Returned to Origin' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'EXPIRED', label: 'Expired' },
];

export const PAYMENT_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'UNPAID', label: 'Unpaid' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PAID', label: 'Paid' },
  { value: 'PARTIALLY_REFUNDED', label: 'Partially Refunded' },
  { value: 'REFUNDED', label: 'Refunded' },
];

/** Values are the API's own `property,direction` sort format. */
export const ORDER_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'createdAt,DESC', label: 'Newest First' },
  { value: 'createdAt,ASC', label: 'Oldest First' },
  { value: 'updatedAt,DESC', label: 'Recently Updated' },
  { value: 'totalMinor,ASC', label: 'Total Amount: Low to High' },
  { value: 'totalMinor,DESC', label: 'Total Amount: High to Low' },
  { value: 'orderNumber,ASC', label: 'Order Number: Ascending' },
  { value: 'orderNumber,DESC', label: 'Order Number: Descending' },
];

const ORDER_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  ORDER_STATUS_OPTIONS.map((option) => [option.value, option.label]),
);

const PAYMENT_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  PAYMENT_STATUS_OPTIONS.map((option) => [option.value, option.label]),
);

const REVIEW_REASON_LABELS: Record<string, string> = {
  AMOUNT_MISMATCH: 'Amount mismatch',
  REFERENCE_MISMATCH: 'Reference mismatch',
  PAID_AFTER_EXPIRY: 'Paid after expiry',
  STOCK_NOT_HELD: 'Stock not held',
  DUPLICATE_PAYMENT: 'Duplicate payment',
  REFUNDED_IN_PAYPAL: 'Refunded in PayPal',
  REFUND_FAILED: 'Refund failed',
  CHARGEBACK: 'Chargeback',
  FRAUD_RISK: 'Fraud Risk Review',
};

const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  READY: 'Ready',
  PICKING: 'Picking',
  PACKED: 'Packed',
  BOOKED: 'Booked',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'In Transit',
  CUSTOMS_CLEARANCE: 'Customs Clearance',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery Failed',
  RETURNED_TO_ORIGIN: 'Returned to Origin',
  CANCELLED: 'Cancelled',
};

const ACTOR_LABELS: Record<string, string> = {
  CUSTOMER: 'Customer',
  STAFF: 'Staff',
  SYSTEM: 'System',
  PAYMENT: 'Payment service',
};

export function orderStatusLabel(value?: string | null): string {
  if (!value) return '—';
  return ORDER_STATUS_LABELS[value] ?? humanizeStatus(value);
}

export function paymentStatusLabel(value?: string | null): string {
  if (!value) return '—';
  return PAYMENT_STATUS_LABELS[value] ?? humanizeStatus(value);
}

export function reviewReasonLabel(value?: string | null): string {
  if (!value) return '—';
  return REVIEW_REASON_LABELS[value] ?? humanizeStatus(value);
}

/** The API puts an order on hold from this score. */
const RISK_HOLD_SCORE = 50;

/** How to mark the API's fraud score; null while there is none. The score itself is never changed. */
export function orderRisk(score?: number | null): { label: string; tone: BadgeTone } | null {
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  return score >= RISK_HOLD_SCORE ? { label: 'High risk', tone: 'red' } : { label: 'Low risk', tone: 'green' };
}

export function shipmentStatusLabel(value?: string | null): string {
  if (!value) return '—';
  return SHIPMENT_STATUS_LABELS[value] ?? humanizeStatus(value);
}

export function actorLabel(value?: string | null): string {
  if (!value) return '—';
  return ACTOR_LABELS[value] ?? humanizeStatus(value);
}

export function orderStatusBadgeTone(value?: string | null): BadgeTone {
  return orderStatusTone(value);
}

export function paymentStatusBadgeTone(value?: string | null): BadgeTone {
  return orderPaymentStatusTone(value);
}

export function shipmentStatusBadgeTone(value?: string | null): BadgeTone {
  switch (value) {
    case 'DELIVERED':
      return 'green';
    case 'DELIVERY_FAILED':
    case 'CANCELLED':
    case 'RETURNED_TO_ORIGIN':
      return 'red';
    case 'READY':
    case 'PICKING':
    case 'PACKED':
      return 'gray';
    case 'BOOKED':
    case 'SHIPPED':
    case 'IN_TRANSIT':
    case 'CUSTOMS_CLEARANCE':
    case 'OUT_FOR_DELIVERY':
      return 'blue';
    default:
      return 'gray';
  }
}

export function flaggedTone(flagged?: boolean | null): BadgeTone {
  return flagged ? 'red' : 'gray';
}

export function formatTotal(total?: Money | null, totalMinor?: number | null): string {
  if (total) {
    const money = total.amount || total.amountMinor != null
      ? total
      : typeof totalMinor === 'number'
        ? { ...total, amount: (totalMinor / 100).toFixed(2), amountMinor: totalMinor }
        : total;
    return formatMoney(money);
  }
  if (typeof totalMinor === 'number') {
    return formatMoney({ amount: (totalMinor / 100).toFixed(2), amountMinor: totalMinor, currency: 'USD' });
  }
  return '—';
}

const TERMINAL_ORDER_STATUSES = new Set<string>(['DELIVERED', 'CANCELLED', 'REFUNDED', 'EXPIRED']);
const CANCELLABLE_ORDER_STATUSES = new Set<string>([
  'PENDING_PAYMENT',
  'PAYMENT_PENDING_REVIEW',
  'PAID',
  'PROCESSING',
  'PACKED',
  'ON_HOLD',
]);
const HOLDABLE_ORDER_STATUSES = new Set<string>(['PAID', 'PROCESSING', 'PACKED']);

export function isTerminalOrderStatus(status?: string | null): boolean {
  return status ? TERMINAL_ORDER_STATUSES.has(status) : false;
}

export function canCancelOrder(status?: string | null): boolean {
  return status ? CANCELLABLE_ORDER_STATUSES.has(status) : false;
}

export function canHoldOrder(status?: string | null): boolean {
  return status ? HOLDABLE_ORDER_STATUSES.has(status) : false;
}

export function canResumeOrder(status?: string | null): boolean {
  return status === 'ON_HOLD';
}

/**
 * POST /admin/orders/{id}/status-override: "Before shipping, only PAID, PROCESSING, PACKED and
 * ON_HOLD are possible; after shipping, only shipped statuses, and the parcel changes too."
 * The backend still validates every override.
 */
const OVERRIDE_PRE_SHIP_TARGETS = ['PAID', 'PROCESSING', 'PACKED', 'ON_HOLD'];
const SHIPPED_ORDER_STATUSES = new Set<string>([
  'SHIPPED',
  'IN_TRANSIT',
  'CUSTOMS_CLEARANCE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_ORIGIN',
]);
/** Cancelled, refunded and expired orders are closed; an override cannot reopen them. */
const NOT_OVERRIDABLE_STATUSES = new Set<string>(['CANCELLED', 'REFUNDED', 'EXPIRED']);

export function canOverrideOrder(status?: string | null): boolean {
  return status ? !NOT_OVERRIDABLE_STATUSES.has(status) : false;
}

export type OrderRole = 'SUPPORT' | 'ADMIN' | 'SUPER_ADMIN' | 'NONE';

export interface OrderPermissions {
  role: OrderRole;
  canView: boolean;
  canAddNote: boolean;
  canCancel: boolean;
  canHold: boolean;
  canResume: boolean;
  canExport: boolean;
  canOverrideStatus: boolean;
}

export function resolveOrderRole(role: unknown): OrderRole {
  const normalized = normalizeRole(role);
  if (normalized === 'SUPER_ADMIN' || normalized === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (normalized.includes('ADMIN')) return 'ADMIN';
  if (normalized.includes('SUPPORT')) return 'SUPPORT';
  return 'NONE';
}

export function getOrderPermissions(role: unknown): OrderPermissions {
  const resolved = resolveOrderRole(role);
  const staff = resolved !== 'NONE';
  const admin = resolved === 'ADMIN' || resolved === 'SUPER_ADMIN';
  const superAdmin = resolved === 'SUPER_ADMIN';
  return {
    role: resolved,
    canView: staff,
    canAddNote: staff,
    canCancel: admin,
    canHold: admin,
    canResume: admin,
    canExport: admin,
    canOverrideStatus: superAdmin,
  };
}

export function permissionDeniedMessage(action: string, permissions: OrderPermissions): string {
  if (permissions.role === 'NONE') return 'You do not have access to manage orders.';
  if (permissions.role === 'SUPPORT') {
    return `Support staff can view orders and add notes, but cannot ${action}.`;
  }
  return `Only a Super Admin can ${action}.`;
}

/** The statuses a Super Admin may pick for a manual override, by whether the order has shipped. */
export function overrideStatusOptions(current?: string | null): { value: AdminOrderStatus; label: string }[] {
  const shipped = Boolean(current && SHIPPED_ORDER_STATUSES.has(current));
  return ORDER_STATUS_OPTIONS.filter((option) => option.value !== current
    && (shipped ? SHIPPED_ORDER_STATUSES.has(option.value) : OVERRIDE_PRE_SHIP_TARGETS.includes(option.value)));
}

/** Midnight UTC of a picked date, or of the day after it: the API's `to` means "placed before". */
function utcMidnight(date: string, addDays = 0): string | undefined {
  const day = date ? new Date(`${date}T00:00:00Z`) : null;
  if (!day || Number.isNaN(day.getTime())) return undefined;
  day.setUTCDate(day.getUTCDate() + addDays);
  return day.toISOString().replace('.000Z', 'Z');
}

export function buildOrderQueryRecord(
  values: OrderFilterValues,
  extra: Partial<OrderListQuery> = {},
): OrderListQuery {
  const country = values.country.trim().toUpperCase();
  const state = values.state.trim().toUpperCase();
  return {
    status: values.status || undefined,
    paymentStatus: values.paymentStatus || undefined,
    from: utcMidnight(values.from),
    to: utcMidnight(values.to, 1),
    customer: values.customer.trim() || undefined,
    orderNumber: values.orderNumber.trim() || undefined,
    country: country || undefined,
    state: state || undefined,
    flagged: values.flagged === '' ? undefined : values.flagged === 'true',
    ...extra,
  };
}

export function orderCsvFilename(now: Date = new Date()): string {
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `orders-export-${stamp}.csv`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** An order action's error for staff: the backend's reason without its leading error code. */
export function orderActionErrorMessage(error: unknown): string {
  switch (errorStatus(error)) {
    case 403:
      return 'You do not have permission to perform this action on this order.';
    case 404:
      return 'Order not found. It may have been removed.';
    default: {
      const text = errorMessage(error, '').replace(/^[A-Z][A-Z_]+:\s*/, '');
      return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'The action could not be completed.';
    }
  }
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof (error as { status?: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }
  return undefined;
}

/** Messages for the orders list (GET /admin/orders) and an order (GET /admin/orders/{id}). */
export function orderLoadErrorMessage(error: unknown, kind: 'list' | 'detail'): string {
  const status = errorStatus(error);
  const message = error instanceof Error && error.message ? error.message : '';
  switch (status) {
    case 400:
      return `Some filters or the sort order are not valid. ${message || 'Check the filters and try again.'}`.trim();
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return kind === 'list'
        ? 'You do not have permission to view orders.'
        : 'You do not have permission to view this order.';
    case 404:
      return kind === 'detail'
        ? 'Order not found. It may have been removed, or the link is wrong.'
        : message || 'Orders could not be found.';
    default:
      if (status && status >= 500) return 'The server could not load orders right now. Please try again.';
      return message || (kind === 'list' ? 'Failed to load orders.' : 'Failed to load order details.');
  }
}

/**
 * Order statuses in which a pre-order hold can still be waiting. Shipped, delivered,
 * cancelled and expired orders have no waiting units, so they are never looked up.
 */
const PREORDER_LOOKUP: Record<string, Array<'ACTIVE' | 'CONFIRMED' | 'ALLOCATED'>> = {
  PENDING_PAYMENT: ['ACTIVE'],
  PAYMENT_PENDING_REVIEW: ['ACTIVE', 'CONFIRMED'],
  PAID: ['CONFIRMED', 'ALLOCATED'],
  PROCESSING: ['CONFIRMED', 'ALLOCATED'],
  PACKED: ['ALLOCATED'],
  ON_HOLD: ['CONFIRMED', 'ALLOCATED'],
};

export function preorderStatusesFor(orderStatus?: string | null): Array<'ACTIVE' | 'CONFIRMED' | 'ALLOCATED'> {
  return PREORDER_LOOKUP[String(orderStatus || '').toUpperCase()] ?? [];
}

/** Badge for a pre-ordered line; CONFIRMED (paid, no stock yet) reads "Waiting for Stock". */
export function preorderBadge(status?: string | null): { label: string; tone: AdminBadgeTone } | null {
  switch (String(status || '').toUpperCase()) {
    case 'CONFIRMED':
      return { label: 'Waiting for Stock', tone: 'saffron' };
    case 'ALLOCATED':
      return { label: 'Pre-order · stock allocated', tone: 'green' };
    case 'ACTIVE':
      return { label: 'Pre-order · awaiting payment', tone: 'gray' };
    default:
      return null;
  }
}

export type { AdminBadgeTone };
