/** A refund above what the signed-in role may approve: HTTP 403 with this errorCode. */
export const REFUND_ABOVE_ROLE_LIMIT = 'REFUND_ABOVE_ROLE_LIMIT';

export const REFUND_ABOVE_ROLE_LIMIT_MESSAGE =
  'Yeh refund aapki limit se zyada hai, ADMIN/SUPER_ADMIN se approve karwayein.';

/** GET /api/v1/admin/refund-limits/me — RefundLimit (OpenAPI). */
export interface RefundLimit {
  currency?: string | null;
  /** Null when there is no limit. */
  maxRefund?: string | null;
  unlimited?: boolean;
}

/** The limit in cents; minor is null only when the API said there is no limit. */
export interface RoleRefundLimit {
  currency: string;
  minor: number | null;
}

/** "50.00" → 5000 without floating-point maths. Digits past the cents are dropped, never rounded up. */
function decimalToMinor(value: unknown): number | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '');
  if (!match) return null;
  const minor = Number(match[1] + (match[2] ?? '').padEnd(2, '0').slice(0, 2));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Null for anything that is not a usable limit, so bad data is never read as unlimited. */
export function toRoleRefundLimit(limit: RefundLimit | null | undefined): RoleRefundLimit | null {
  if (!limit || typeof limit !== 'object') return null;
  const currency = typeof limit.currency === 'string' ? limit.currency.trim().toUpperCase() : '';
  if (limit.unlimited === true) return { currency, minor: null };
  const minor = decimalToMinor(limit.maxRefund);
  return minor !== null && /^[A-Z]{3}$/.test(currency) ? { currency, minor } : null;
}

export function formatRefundLimit(limit: RoleRefundLimit): string {
  if (limit.minor === null) return '';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: limit.currency }).format(limit.minor / 100);
}

/** Why this amount cannot be submitted, or '' when it is within the limit. The API has the final word. */
export function refundLimitError(amountMinor: number | null | undefined, currency: string, limit: RoleRefundLimit | null): string {
  if (!limit || limit.minor === null || amountMinor == null || !Number.isFinite(amountMinor)) return '';
  if (currency.toUpperCase() !== limit.currency || amountMinor <= limit.minor) return '';
  return `This amount is above your refund approval limit of ${formatRefundLimit(limit)}. Enter a smaller amount or ask someone with a higher limit.`;
}

/** The message for REFUND_ABOVE_ROLE_LIMIT; null for every other error, including other 403s. */
export function refundRoleLimitMessage(error: unknown): string | null {
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  if (!data || typeof data !== 'object') return null;
  return (data as { errorCode?: unknown }).errorCode === REFUND_ABOVE_ROLE_LIMIT ? REFUND_ABOVE_ROLE_LIMIT_MESSAGE : null;
}
