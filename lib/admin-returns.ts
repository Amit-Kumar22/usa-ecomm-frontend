import { refundRoleLimitMessage } from './refund-limit';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import type { AdminOrder } from '../types/admin-orders.types';
import type { AdminReturn, AdminReturnSettings, ReturnSettingsRequest } from '../types/admin-return.types';
import type { ReturnStatus } from '../types/return.types';
import { errorStatus } from './issues';

/** Limits from Swagger (ReturnSettingsRequest, ReturnDecisionRequest, ReturnRefundRequest, label upload). */
export const ADMIN_RETURN_LIMITS = {
  windowMin: 1,
  windowMax: 365,
  restockMax: 100,
  instructionsMax: 2000,
  noteMax: 1000,
  carrierMax: 60,
  trackingMax: 80,
  labelMaxBytes: 5 * 1024 * 1024,
  refundMin: 0.01,
} as const;

export const LABEL_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export const LABEL_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';

export const ADMIN_RETURN_STATUSES: Array<{ value: ReturnStatus | ''; label: string }> = [
  { value: '', label: 'All returns' },
  { value: 'REQUESTED', label: 'Requested' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'SHIPPED_BACK', label: 'Shipped back' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export type AdminReturnAction = 'approve' | 'reject' | 'uploadLabel' | 'downloadLabel' | 'receive' | 'refund';

/** What staff can do in each status (the API still decides; a 409 is shown as is). */
export function adminReturnActions(record: Pick<AdminReturn, 'status' | 'hasLabel'>): Record<AdminReturnAction, boolean> {
  const s = String(record.status || '').toUpperCase();
  return {
    approve: s === 'REQUESTED',
    reject: s === 'REQUESTED',
    uploadLabel: s === 'APPROVED',
    downloadLabel: (s === 'APPROVED' || s === 'SHIPPED_BACK') && record.hasLabel === true,
    receive: s === 'APPROVED' || s === 'SHIPPED_BACK',
    refund: s === 'RECEIVED',
  };
}

/* ---------- Settings ---------- */

export interface ReturnSettingsForm {
  enabled: boolean;
  windowDays: string;
  apparelReturnable: boolean;
  foodReturnable: boolean;
  customerPaysReturnShipping: boolean;
  returnShippingFee: string;
  restockingFeePercent: string;
  storeCreditAllowed: boolean;
  instructions: string;
}

export type ReturnSettingsErrors = Partial<Record<'windowDays' | 'returnShippingFee' | 'restockingFeePercent' | 'instructions', string>>;

function moneyText(money?: { amount?: string | number | null; amountMinor?: number | null } | null): string {
  if (!money) return '0.00';
  if (typeof money.amountMinor === 'number' && Number.isFinite(money.amountMinor)) return (money.amountMinor / 100).toFixed(2);
  const n = Number(money.amount);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

/** Form values from GET: every field, so a PUT keeps what the admin did not touch. */
export function settingsToForm(settings: AdminReturnSettings): ReturnSettingsForm {
  return {
    enabled: settings.enabled === true,
    windowDays: settings.windowDays != null ? String(settings.windowDays) : '',
    apparelReturnable: settings.apparelReturnable === true,
    foodReturnable: settings.foodReturnable === true,
    customerPaysReturnShipping: settings.customerPaysReturnShipping === true,
    returnShippingFee: moneyText(settings.returnShippingFee),
    restockingFeePercent: settings.restockingFeePercent != null ? String(Number(settings.restockingFeePercent)) : '0',
    storeCreditAllowed: settings.storeCreditAllowed === true,
    instructions: settings.instructions ?? '',
  };
}

/** Validates and builds the full PUT body (integer window, numeric fee and percent). */
export function buildSettingsRequest(form: ReturnSettingsForm): { errors: ReturnSettingsErrors; payload: ReturnSettingsRequest | null } {
  const errors: ReturnSettingsErrors = {};
  const windowText = form.windowDays.trim();
  const windowDays = Number(windowText);
  if (!/^\d+$/.test(windowText)) errors.windowDays = 'Enter a whole number of days.';
  else if (windowDays < ADMIN_RETURN_LIMITS.windowMin || windowDays > ADMIN_RETURN_LIMITS.windowMax) errors.windowDays = `Use ${ADMIN_RETURN_LIMITS.windowMin}–${ADMIN_RETURN_LIMITS.windowMax} days.`;

  const feeText = form.returnShippingFee.trim().replace(/^\$/, '');
  const fee = Number(feeText);
  if (!/^\d+(\.\d{1,2})?$/.test(feeText)) errors.returnShippingFee = 'Enter an amount like 8 or 12.99.';
  else if (fee < 0) errors.returnShippingFee = 'The fee cannot be negative.';

  const pctText = form.restockingFeePercent.trim().replace(/%$/, '');
  const pct = Number(pctText);
  if (!/^\d+(\.\d{1,2})?$/.test(pctText)) errors.restockingFeePercent = 'Enter a percentage like 10.';
  else if (pct < 0 || pct > ADMIN_RETURN_LIMITS.restockMax) errors.restockingFeePercent = 'Use 0–100%.';

  if (form.instructions.length > ADMIN_RETURN_LIMITS.instructionsMax) errors.instructions = `Use at most ${ADMIN_RETURN_LIMITS.instructionsMax} characters.`;

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  return {
    errors,
    payload: {
      enabled: form.enabled,
      windowDays,
      apparelReturnable: form.apparelReturnable,
      foodReturnable: form.foodReturnable,
      customerPaysReturnShipping: form.customerPaysReturnShipping,
      returnShippingFee: Math.round(fee * 100) / 100,
      restockingFeePercent: Math.round(pct * 100) / 100,
      storeCreditAllowed: form.storeCreditAllowed,
      instructions: form.instructions.trim(),
    },
  };
}

/* ---------- Refund / label validation ---------- */

/** Empty means "use expectedRefund" (amount left out). */
export function parseRefundAmount(text: string): { error: string; amount: number | undefined } {
  const t = text.trim().replace(/^\$/, '');
  if (!t) return { error: '', amount: undefined };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { error: 'Enter an amount like 20 or 19.99.', amount: undefined };
  const n = Number(t);
  if (!Number.isFinite(n) || n < ADMIN_RETURN_LIMITS.refundMin) return { error: 'The amount must be at least $0.01.', amount: undefined };
  return { error: '', amount: Math.round(n * 100) / 100 };
}

export function validateLabelFile(file: File): string {
  const type = (file.type || '').toLowerCase();
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const okType = (LABEL_TYPES as readonly string[]).includes(type) || (!type && ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext));
  if (!okType) return 'Use a PDF, JPEG, PNG or WebP file.';
  if (file.size > ADMIN_RETURN_LIMITS.labelMaxBytes) return 'The file is larger than 5 MB.';
  if (file.size === 0) return 'The file is empty.';
  return '';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ---------- Errors ---------- */

export function adminReturnError(err: unknown, fallback: string): string {
  const aboveLimit = refundRoleLimitMessage(err);
  if (aboveLimit) return aboveLimit;
  const status = errorStatus(err);
  const detail = err instanceof Error ? err.message.trim() : '';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to manage returns.';
  if (status === 404) return detail && !/^Product '/.test(detail) ? detail : 'This return (or its label) was not found.';
  if (status === 409) return detail || 'This return has moved on to another status. The latest status is shown.';
  if (status === 413) return 'The file is too large. Use a file up to 5 MB.';
  if (status === 422) return detail || 'This amount is more than can be refunded.';
  if (status === 400) return detail || 'Please check the values and try again.';
  if (status !== undefined && status >= 500) return 'Something went wrong on the server. Please try again.';
  return detail || fallback;
}

/* ---------- Order join (customer, product names) ---------- */

/**
 * A return carries only orderId/orderNumber and {variantId, quantity} lines, so the customer and
 * product names come from the admin order. Read once per order and shared.
 */
const orderCache = new Map<string, Promise<AdminOrder | null>>();

export function loadAdminReturnOrder(orderId: string, token: string): Promise<AdminOrder | null> {
  const hit = orderCache.get(orderId);
  if (hit) return hit;
  const pending = adminOrdersService.getById(orderId, token).catch(() => {
    orderCache.delete(orderId);
    return null;
  });
  orderCache.set(orderId, pending);
  return pending;
}

export function returnLineName(order: AdminOrder | null | undefined, variantId?: string | null): { name: string; variant: string; sku: string } {
  const item = order?.order?.items?.find((i) => i.variantId === variantId);
  return { name: item?.productName || 'Item', variant: item?.variantName || '', sku: item?.sku || '' };
}
