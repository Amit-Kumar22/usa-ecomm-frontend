import type { ExchangeRate, ExchangeRateRequest } from '../types/exchange-rate.types';

/** ExchangeRateRequest limits (OpenAPI). */
export const MIN_EXCHANGE_RATE = 1;
export const MAX_EXCHANGE_RATE = 1000;
export const MAX_EXCHANGE_NOTE_LENGTH = 255;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function apiStatus(error: unknown): number | undefined {
  return error && typeof error === 'object' && typeof (error as { status?: unknown }).status === 'number'
    ? (error as { status: number }).status
    : undefined;
}

export function validateEffectiveDate(value: string): string | undefined {
  if (!value.trim()) return 'Effective date is required.';
  if (!DATE_PATTERN.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) {
    return 'Enter a valid date.';
  }
  return undefined;
}

export function validateRate(value: string): { value?: number; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) return { error: 'Exchange rate is required.' };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return { error: 'Enter a valid number.' };
  if (parsed < MIN_EXCHANGE_RATE || parsed > MAX_EXCHANGE_RATE) {
    return { error: `Rate must be between ${MIN_EXCHANGE_RATE} and ${MAX_EXCHANGE_RATE}.` };
  }
  return { value: parsed };
}

export function buildExchangeRateRequest(effectiveDate: string, rate: number, note: string): ExchangeRateRequest {
  const trimmed = note.trim();
  return { effectiveDate, rate, ...(trimmed ? { note: trimmed } : {}) };
}

/** Newest effective date first (the API's order; kept stable if a page arrives unsorted). */
export function sortByEffectiveDateDesc(rates: ExchangeRate[]): ExchangeRate[] {
  return [...rates].sort((left, right) => (right.effectiveDate || '').localeCompare(left.effectiveDate || ''));
}

/** "Dec 1, 2026" from a plain YYYY-MM-DD date, without shifting it across time zones. */
export function formatEffectiveDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(DATE_PATTERN.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRateValue(rate?: number | null): string {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '—';
  return rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

export function formatUpdatedAt(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function exchangeRateErrorMessage(error: unknown, fallback: string): string {
  const status = apiStatus(error);
  const message = error instanceof Error && error.message ? error.message : '';
  switch (status) {
    case 400:
      return message || 'The exchange rate is not valid. Check the date and rate.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'Exchange rates can only be managed by ADMIN or SUPER_ADMIN accounts.';
    case 404:
      return 'This exchange rate no longer exists. The list has been refreshed.';
    case 409:
      return 'A rate from that effective date already exists. Edit that rate or choose another date.';
    default:
      if (status && status >= 500) return 'The server could not complete the request. Please try again.';
      return message || fallback;
  }
}
