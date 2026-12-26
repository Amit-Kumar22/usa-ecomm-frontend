import type { AdminPreorderVariant, PreorderSettingsRequest } from '../types/admin-preorder.types';

/** PreorderSettingsRequest limits. */
export const PREORDER_LIMITS = { maxQuantityMin: 0, maxQuantityMax: 100000, noteMax: 300 } as const;

export const PREORDER_ORDER_STATUSES = [
  { value: 'CONFIRMED', label: 'Confirmed', meaning: 'Paid, waiting for stock' },
  { value: 'ALLOCATED', label: 'Allocated', meaning: 'Stock set aside' },
  { value: 'ACTIVE', label: 'Active', meaning: 'Not paid yet' },
  { value: 'RELEASED', label: 'Released', meaning: 'Cancelled or expired' },
] as const;

export function preorderOrderTone(status?: string | null): string {
  switch (status) {
    case 'CONFIRMED': return 'saffron';
    case 'ALLOCATED': return 'green';
    case 'ACTIVE': return 'blue';
    default: return 'gray';
  }
}

export interface PreorderSettingsForm {
  enabled: boolean;
  maxQuantity: string;
  shipsOn: string;
  note: string;
}

export function toPreorderForm(v?: AdminPreorderVariant | null): PreorderSettingsForm {
  return {
    enabled: Boolean(v?.enabled),
    maxQuantity: v?.maxQuantity != null ? String(v.maxQuantity) : '',
    shipsOn: v?.shipsOn ? String(v.shipsOn).slice(0, 10) : '',
    note: v?.note ?? '',
  };
}

export type PreorderFormErrors = Partial<Record<keyof PreorderSettingsForm, string>>;

/** Validates against the Swagger limits and builds the full PUT body. */
export function buildPreorderRequest(form: PreorderSettingsForm): { errors: PreorderFormErrors; payload: PreorderSettingsRequest | null } {
  const errors: PreorderFormErrors = {};
  const qtyText = form.maxQuantity.trim();
  const qty = Number(qtyText);
  if (!qtyText) errors.maxQuantity = 'Enter the total units that can be pre-ordered (0 or more).';
  else if (!/^\d+$/.test(qtyText) || !Number.isInteger(qty)) errors.maxQuantity = 'Use a whole number.';
  else if (qty < PREORDER_LIMITS.maxQuantityMin || qty > PREORDER_LIMITS.maxQuantityMax) {
    errors.maxQuantity = `Use ${PREORDER_LIMITS.maxQuantityMin}–${PREORDER_LIMITS.maxQuantityMax.toLocaleString('en-US')}.`;
  }
  const shipsOn = form.shipsOn.trim();
  if (shipsOn && !/^\d{4}-\d{2}-\d{2}$/.test(shipsOn)) errors.shipsOn = 'Pick a valid date.';
  const note = form.note.trim();
  if (note.length > PREORDER_LIMITS.noteMax) errors.note = `Use at most ${PREORDER_LIMITS.noteMax} characters.`;
  if (Object.keys(errors).length) return { errors, payload: null };
  return {
    errors,
    payload: { enabled: form.enabled, maxQuantity: qty, note, ...(shipsOn ? { shipsOn } : {}) },
  };
}

/** Field errors from a 400 VALIDATION_FAILED, keyed by form field. */
export function preorderFieldErrors(err: unknown): PreorderFormErrors {
  const data = (err as { data?: unknown } | null)?.data;
  const list = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  const out: PreorderFormErrors = {};
  if (Array.isArray(list)) {
    for (const item of list as Array<{ field?: unknown; message?: unknown }>) {
      const field = item?.field;
      if ((field === 'enabled' || field === 'maxQuantity' || field === 'shipsOn' || field === 'note') && !out[field]) {
        out[field] = typeof item.message === 'string' ? item.message : 'is invalid';
      }
    }
  }
  return out;
}

export function adminPreorderError(err: unknown, action: string): string {
  const e = err as { status?: unknown; data?: unknown } | null;
  const status = typeof e?.status === 'number' ? e.status : undefined;
  const data = e?.data && typeof e.data === 'object' ? e.data as Record<string, unknown> : {};
  const detail = typeof data.detail === 'string' ? data.detail : '';
  if (status === 401) return `Your admin session expired. Sign in again to ${action}.`;
  if (status === 403) return `Your account does not have permission to ${action}.`;
  if (status === 404) return 'This variant was not found. It may have been deleted.';
  if (status === 400) return detail || 'Some values are invalid. Check the form and try again.';
  if (status === undefined && err instanceof TypeError) return 'Could not reach the server. Check your connection and try again.';
  return detail || (err instanceof Error && err.message) || `Could not ${action}.`;
}

/** "10 Jan 2027" from YYYY-MM-DD without a time-zone shift; ISO date-times as local dates. */
export function formatPreorderDate(value?: string | null, withTime = false): string {
  if (!value) return '';
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (day) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${Number(day[3])} ${months[Number(day[2]) - 1] ?? ''} ${day[1]}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}
