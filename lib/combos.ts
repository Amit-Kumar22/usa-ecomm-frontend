import type { Money } from '../types/category.types';
import type { Combo } from '../types/combo.types';
import { errorStatus } from './issues';

/** POST /cart/combos/{comboId}?sets: 1-10 (Swagger). */
export const COMBO_SETS = { min: 1, max: 10 } as const;

export function comboHref(slug?: string | null): string {
  return slug ? `/combos/${encodeURIComponent(slug)}` : '/combos';
}

export function productHref(slug?: string | null): string | null {
  return slug ? `/products/${encodeURIComponent(slug)}` : null;
}

export function clampSets(n: number): number {
  if (!Number.isFinite(n)) return COMBO_SETS.min;
  return Math.min(COMBO_SETS.max, Math.max(COMBO_SETS.min, Math.floor(n)));
}

function minorOf(m?: Money | null): number | null {
  if (!m) return null;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const n = Number(m.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** A money value times n (e.g. one set's price times the chosen sets). */
export function timesMoney(m: Money | null | undefined, n: number): Money | null {
  const minor = minorOf(m);
  if (!m || minor === null) return null;
  const total = minor * n;
  return { ...m, amountMinor: total, amount: (total / 100).toFixed(2) };
}

export const hasMoney = (m?: Money | null): m is Money => (minorOf(m) ?? 0) > 0;

/**
 * Buyable now, from the backend's own flags only: active, available, and it has items.
 * No date maths here; the API already leaves ended combos out (404 / not listed).
 */
export function comboPurchasable(c?: Combo | null): boolean {
  return Boolean(c && c.active === true && c.available !== false && Array.isArray(c.items) && c.items.length > 0);
}

/** Why a combo can't be bought, for the message under the button; '' when it can. */
export function comboUnavailableReason(c?: Combo | null): string {
  if (!c) return 'This combo offer is no longer available.';
  if (c.active !== true) return 'This combo offer is not active right now.';
  if (!Array.isArray(c.items) || c.items.length === 0) return 'This combo has no products right now.';
  if (c.available === false) {
    const out = c.items.filter((i) => i.available === false).map((i) => i.productName).filter(Boolean);
    return out.length > 0
      ? `Currently unavailable: ${out.join(', ')} ${out.length === 1 ? 'is' : 'are'} out of stock.`
      : 'Currently unavailable: some items are out of stock.';
  }
  return '';
}

/** "15% off" for PERCENTAGE, "$2.00 off" for FLAT, '' when there is no discount to show. */
export function comboDiscountLabel(c: Combo, money: (m: Money) => string): string {
  const type = String(c.discountType || '').toUpperCase();
  if (type === 'PERCENTAGE') {
    const pct = Number(c.percentOff);
    if (Number.isFinite(pct) && pct > 0) return `${Number.isInteger(pct) ? pct : Number(pct.toFixed(2))}% off`;
  }
  if (type === 'FLAT' && hasMoney(c.amountOff)) return `${money(c.amountOff)} off`;
  return '';
}

export function discountTypeText(type?: string | null): string {
  const t = String(type || '').toUpperCase();
  if (t === 'PERCENTAGE') return 'Percentage discount';
  if (t === 'FLAT') return 'Flat discount';
  return '';
}

/** The struck-through price: the higher of regular and today's set price, when above the combo price. */
export function comboCompareAt(c: Combo): Money | null {
  const combo = minorOf(c.comboPrice);
  const candidates = [c.regularPrice, c.setPrice].filter(hasMoney);
  const best = candidates.sort((a, b) => (minorOf(b) ?? 0) - (minorOf(a) ?? 0))[0] ?? null;
  return best && combo !== null && (minorOf(best) ?? 0) > combo ? best : null;
}

export function unitsInSet(c: Combo): number {
  return (c.items ?? []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
}

export function formatComboDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** "Valid Dec 20, 2026 – Jan 24, 2027", "Ends Jan 24, 2027", or '' with no dates. */
export function comboValidityText(c: Combo): string {
  const from = formatComboDate(c.validFrom);
  const to = formatComboDate(c.validTo);
  if (from && to) return `Valid ${from} – ${to}`;
  if (to) return `Offer ends ${to}`;
  if (from) return `Valid from ${from}`;
  return '';
}

function errorCodeOf(err: unknown): string {
  const data = (err as { data?: unknown } | null)?.data;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  return typeof code === 'string' ? code.toUpperCase() : '';
}

function backendMessage(err: unknown): string {
  const data = (err as { data?: unknown } | null)?.data;
  const detail = data && typeof data === 'object' ? (data as { detail?: unknown }).detail : undefined;
  return typeof detail === 'string' && detail.trim() ? detail.trim() : '';
}

/**
 * Add-to-cart errors. Documented codes (404, 409 INSUFFICIENT_STOCK, 422 PRODUCT_UNAVAILABLE /
 * MAX_QUANTITY_EXCEEDED / CART_LIMIT_REACHED) get a plain-language line with the backend's
 * detail kept; anything else shows the backend's message as it is.
 */
export function comboCartErrorMessage(err: unknown, sets: number): string {
  const status = errorStatus(err);
  const code = errorCodeOf(err);
  const detail = backendMessage(err);
  // Keep a specific backend detail (e.g. which item); skip generic titles and bare codes.
  const specific = detail && !/^(insufficient stock|product unavailable)$/i.test(detail) && !/^[A-Z_, ]+$/.test(detail);
  const withDetail = (text: string) => (specific ? `${text} ${/[.!?]$/.test(detail) ? detail : `${detail}.`}` : text);
  if (status === undefined && err instanceof TypeError) return 'We could not reach the store. Check your connection and try again.';
  if (status === 429) return 'Too many cart requests. Please wait a few seconds and try again.';
  if (status === 404 || code === 'RESOURCE_NOT_FOUND') return 'This combo offer has ended or is no longer available.';
  if (code === 'INSUFFICIENT_STOCK' || status === 409) {
    return withDetail(sets > 1 ? `There isn’t enough stock for ${sets} sets of this combo. Try fewer sets.` : 'One or more items in this combo are out of stock.');
  }
  if (code === 'MAX_QUANTITY_EXCEEDED') return withDetail('That would go over the purchase limit for an item in this combo. Try fewer sets.');
  if (code === 'CART_LIMIT_REACHED') return withDetail('Your cart is full. Remove something before adding this combo.');
  if (code === 'PRODUCT_UNAVAILABLE') return withDetail('An item in this combo can’t be bought right now.');
  if (err instanceof Error && err.message) return err.message;
  return 'We couldn’t add this combo to your cart. Please try again.';
}
