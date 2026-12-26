import type { DeliveryQuoteOption } from '../types/delivery-quote.types';

/** The API's state and ZIP patterns and quantity limit. */
export const US_STATE_CODE_PATTERN = /^[A-Za-z]{2}$/;
export const US_ZIP_PATTERN = /^\d{5}(-?\d{4})?$/;
export const DELIVERY_QUOTE_MAX_QTY = 50;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-01-04" → {d, m, y}; read as a calendar date so no time zone can shift it. */
function parseDay(value?: string | null): { d: number; m: number; y: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  return { d, m, y };
}

/**
 * The API's arrivesFrom/arrivesBy as "4–9 Jan", "30 Jan – 3 Feb" or "30 Dec 2026 – 4 Jan 2027".
 * Empty when neither date is usable.
 */
export function formatArrivalRange(from?: string | null, by?: string | null): string {
  const a = parseDay(from);
  const b = parseDay(by);
  if (!a && !b) return '';
  if (!a || !b) {
    const one = (a || b)!;
    return `${one.d} ${MONTHS[one.m]}`;
  }
  if (a.y === b.y && a.m === b.m) return a.d === b.d ? `${a.d} ${MONTHS[a.m]}` : `${a.d}–${b.d} ${MONTHS[a.m]}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m]} – ${b.d} ${MONTHS[b.m]}`;
  return `${a.d} ${MONTHS[a.m]} ${a.y} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
}

/** STANDARD → "Standard"; unknown levels are shown as returned, tidied. */
export function serviceLevelLabel(level?: string | null): string {
  if (!level) return 'Delivery';
  return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase().replace(/_/g, ' ');
}

export function businessDaysText(option: DeliveryQuoteOption): string {
  if (option.label) return option.label;
  const { minBusinessDays: min, maxBusinessDays: max } = option;
  if (min != null && max != null) return min === max ? `${min} business days` : `${min}–${max} business days`;
  if (max != null) return `Up to ${max} business days`;
  return '';
}

/** Only a US address can prefill the US delivery estimate. */
export function isUsAddressCountry(country?: string | null): boolean {
  if (!country || !country.trim()) return true;
  return /^(us|usa|u\.s\.a?\.?|united states( of america)?)$/i.test(country.trim());
}

/** The first VALIDATION_FAILED field error per field (state, zip, quantity, variantId). */
export function quoteFieldErrors(err: unknown): Record<string, string> {
  const data = (err as { data?: unknown } | null)?.data;
  const list = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  const out: Record<string, string> = {};
  if (Array.isArray(list)) {
    for (const item of list as Array<{ field?: unknown; message?: unknown }>) {
      const field = typeof item?.field === 'string' ? item.field : '';
      if (field && !out[field]) out[field] = typeof item.message === 'string' ? item.message : 'is invalid';
    }
  }
  return out;
}
