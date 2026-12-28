import type { Segment, SegmentPayload, SegmentRules } from '../types/admin-segment.types';
import type { Money } from '../types/category.types';
import { parseUsd } from './admin-gift-cards';
import { formatCharge, moneyMinorUnits } from './currency';
import { errorStatus } from './issues';

/** Limits from Swagger (SegmentRequest, SegmentCouponsRequest). */
export const SEGMENT_LIMITS = {
  nameMax: 80,
  descriptionMax: 500,
  ordersMax: 100000,
  daysMax: 3650,
  couponsMax: 50,
  couponCodeMax: 40,
} as const;

export const CSV_PRIVACY_NOTE = 'Contains customer personal data. Only email customers with marketing_opt_in = true.';

/* ---------- Form ---------- */

export interface SegmentForm {
  name: string;
  description: string;
  minOrders: string;
  maxOrders: string;
  minSpend: string;
  maxSpend: string;
  orderedWithinDays: string;
  notOrderedForDays: string;
  joinedWithinDays: string;
  states: string[];
  marketingOptIn: boolean;
}
export type SegmentFormErrors = Partial<Record<keyof SegmentForm, string>>;

export const EMPTY_SEGMENT_FORM: SegmentForm = {
  name: '', description: '', minOrders: '', maxOrders: '', minSpend: '', maxSpend: '',
  orderedWithinDays: '', notOrderedForDays: '', joinedWithinDays: '', states: [], marketingOptIn: false,
};

export const SEGMENT_PRESETS: { name: string; hint: string; values: Partial<SegmentForm> }[] = [
  { name: 'Loyal Customers', hint: '3 or more orders', values: { minOrders: '3' } },
  { name: 'Win-back Customers', hint: 'Ordered before, not for 90 days', values: { minOrders: '1', notOrderedForDays: '90' } },
  { name: 'New Customers', hint: 'Joined in 30 days, no orders', values: { joinedWithinDays: '30', maxOrders: '0' } },
];

const text = (n?: number | null) => (n === null || n === undefined ? '' : String(n));
function moneyText(money?: Money | null): string {
  const minor = moneyMinorUnits(money);
  return minor === null ? '' : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

export function segmentToForm(s: Segment): SegmentForm {
  return {
    name: s.name ?? '',
    description: s.description ?? '',
    minOrders: text(s.minOrders),
    maxOrders: text(s.maxOrders),
    minSpend: moneyText(s.minSpend),
    maxSpend: moneyText(s.maxSpend),
    orderedWithinDays: text(s.orderedWithinDays),
    notOrderedForDays: text(s.notOrderedForDays),
    joinedWithinDays: text(s.joinedWithinDays),
    states: s.states ?? [],
    marketingOptIn: s.marketingOptIn === true,
  };
}

/** The rules as numbers. An empty field is null, never 0. `rules` is null while something is invalid. */
export function readRules(form: SegmentForm): { errors: SegmentFormErrors; rules: Required<SegmentRules> | null } {
  const errors: SegmentFormErrors = {};
  const whole = (key: 'minOrders' | 'maxOrders' | 'orderedWithinDays' | 'notOrderedForDays' | 'joinedWithinDays', min: number, max: number) => {
    const value = form[key].trim();
    if (!value) return null;
    const n = Number(value);
    if (/^\d+$/.test(value) && n >= min && n <= max) return n;
    errors[key] = `Use a whole number from ${min} to ${max.toLocaleString('en-US')}.`;
    return null;
  };
  const money = (key: 'minSpend' | 'maxSpend') => {
    if (!form[key].trim()) return null;
    const n = parseUsd(form[key]);
    if (n === null) errors[key] = 'Enter an amount like 100 or 24.99.';
    return n;
  };
  const rules: Required<SegmentRules> = {
    minOrders: whole('minOrders', 0, SEGMENT_LIMITS.ordersMax),
    maxOrders: whole('maxOrders', 0, SEGMENT_LIMITS.ordersMax),
    minSpend: money('minSpend'),
    maxSpend: money('maxSpend'),
    orderedWithinDays: whole('orderedWithinDays', 1, SEGMENT_LIMITS.daysMax),
    notOrderedForDays: whole('notOrderedForDays', 1, SEGMENT_LIMITS.daysMax),
    joinedWithinDays: whole('joinedWithinDays', 1, SEGMENT_LIMITS.daysMax),
    states: form.states,
    marketingOptIn: form.marketingOptIn ? true : null,
  };
  if (rules.minOrders !== null && rules.maxOrders !== null && rules.maxOrders < rules.minOrders) errors.maxOrders = 'The maximum must not be below the minimum.';
  if (rules.minSpend !== null && rules.maxSpend !== null && rules.maxSpend < rules.minSpend) errors.maxSpend = 'The maximum must not be below the minimum.';
  if (rules.orderedWithinDays !== null && rules.notOrderedForDays !== null && rules.notOrderedForDays > rules.orderedWithinDays) {
    errors.notOrderedForDays = 'Nobody can match: this must not be more than “Ordered within”.';
  }
  return { errors, rules: Object.keys(errors).length > 0 ? null : rules };
}

/** Only the rules that are set. */
export function withoutEmptyRules(rules: Required<SegmentRules>): SegmentRules {
  return Object.fromEntries(Object.entries(rules).filter(([, value]) => value !== null && !(Array.isArray(value) && value.length === 0)));
}

/** Create leaves empty rules out; update sends every field, with null for a cleared one. */
export function buildSegmentPayload(form: SegmentForm, mode: 'create' | 'edit'): { errors: SegmentFormErrors; payload: SegmentPayload | null } {
  const { errors, rules } = readRules(form);
  const name = form.name.trim();
  const description = form.description.trim();
  if (!name) errors.name = 'Enter a name.';
  if (!name || !rules) return { errors, payload: null };
  return {
    errors,
    payload: mode === 'edit'
      ? { name, description: description || null, ...rules }
      : { name, ...(description ? { description } : {}), ...withoutEmptyRules(rules) },
  };
}

/** Fields the API rejected, in our own words. */
export function segmentFieldErrors(err: unknown): SegmentFormErrors {
  const list = (err as { data?: { fieldErrors?: unknown } } | null)?.data?.fieldErrors;
  const errors: SegmentFormErrors = {};
  if (!Array.isArray(list)) return errors;
  for (const item of list) {
    const field = String((item as { field?: unknown } | null)?.field ?? '').replace(/\[.*$/, '');
    if (field in EMPTY_SEGMENT_FORM) errors[field as keyof SegmentForm] = 'This value was not accepted.';
  }
  return errors;
}

/* ---------- Display ---------- */

export const countText = (n?: number | null) => (typeof n === 'number' ? n.toLocaleString('en-US') : '—');
export const customersText = (n: number) => `${countText(n)} customer${n === 1 ? '' : 's'}`;

function range(min: string, max: string): string {
  if (min && max) return min === max ? min : `${min} to ${max}`;
  return min ? `${min} or more` : `${max} or less`;
}

/** The rules that are set, in words. */
export function describeRules(s: Segment): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const has = (v: unknown) => v !== null && v !== undefined;
  if (has(s.minOrders) || has(s.maxOrders)) rows.push({ label: 'Paid orders', value: range(text(s.minOrders), text(s.maxOrders)) });
  if (has(s.minSpend) || has(s.maxSpend)) rows.push({ label: 'Total spend', value: range(formatCharge(s.minSpend), formatCharge(s.maxSpend)) });
  if (has(s.orderedWithinDays)) rows.push({ label: 'Last order', value: `within ${s.orderedWithinDays} days` });
  if (has(s.notOrderedForDays)) rows.push({ label: 'No order', value: `for ${s.notOrderedForDays} days or more` });
  if (has(s.joinedWithinDays)) rows.push({ label: 'Joined', value: `within ${s.joinedWithinDays} days` });
  if (s.states?.length) rows.push({ label: 'Shipped to', value: s.states.join(', ') });
  if (s.marketingOptIn === true) rows.push({ label: 'Marketing email', value: 'agreed' });
  return rows;
}

/** "Loyal buyers" → loyal-buyers-customers.csv */
export function segmentCsvFilename(name: string): string {
  const slug = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `${slug || 'segment'}-customers.csv`;
}

/* ---------- Errors ---------- */

type SegmentAction = 'list' | 'details' | 'preview' | 'create' | 'update' | 'delete' | 'customers' | 'export' | 'coupons';

const FALLBACK: Record<SegmentAction, string> = {
  list: 'Segments could not be loaded. Please try again.',
  details: 'The segment could not be loaded. Please try again.',
  preview: 'The preview could not be loaded. Please try again.',
  create: 'We could not confirm that the segment was created. Check the list before trying again.',
  update: 'We could not confirm that the segment was saved. Please try again.',
  delete: 'We could not confirm that the segment was deleted. Please try again.',
  customers: 'The customers could not be loaded. Please try again.',
  export: 'The CSV could not be downloaded. Please try again.',
  coupons: 'We could not confirm that the coupons were saved. Please try again.',
};

/** Our own words for each documented status; the server's text is never shown. */
export function adminSegmentError(err: unknown, action: SegmentAction): string {
  const status = errorStatus(err);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do this. Customer segments are for ADMIN and SUPER_ADMIN.';
  if (status === 404) return 'This segment no longer exists.';
  if (status === 409) return action === 'create' || action === 'update' ? 'Another segment already has this name.' : 'This segment changed in the meantime. Refresh and try again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status === 400 || status === 422) {
    if (action === 'coupons') return 'The coupons were not saved. Check that every code exists under Coupons.';
    if (action === 'create' || action === 'update' || action === 'preview') return 'These rules were not accepted. Check the values and try again.';
  }
  return FALLBACK[action];
}
