import type { Money } from '../types/category.types';
import type { PriceAlert } from '../types/price-alert.types';
import { errorMessage, errorStatus } from './issues';

export const PRICE_ALERT_LIMITS = { targetMin: 0.01, activeMax: 50 } as const;

/** Query parameters that ask a product page to finish a price alert started before sign-in. */
export const PRICE_ALERT_QUERY = { variant: 'priceAlert', target: 'alertTarget' } as const;

export const PRICE_ALERT_STATUS: Record<string, { label: string; hint: string; tone: string }> = {
  ACTIVE: { label: 'Price Alert Active', hint: 'Watching for a lower price', tone: 'green' },
  NOTIFIED: { label: 'Price Drop Notified', hint: 'We have told you about a drop', tone: 'blue' },
};

export function priceAlertStatus(status?: string | null) {
  return PRICE_ALERT_STATUS[String(status || '').toUpperCase()] ?? { label: status || 'Unknown', hint: '', tone: 'gray' };
}

/** Amount in major units (12.99), or null. */
export function moneyAmount(money?: Money | null): number | null {
  if (!money) return null;
  if (typeof money.amountMinor === 'number' && Number.isFinite(money.amountMinor)) return money.amountMinor / 100;
  const n = Number(money.amount);
  return Number.isFinite(n) ? n : null;
}

/**
 * Validates the typed target price (USD). Empty is an error only when a target is required; the
 * API takes no target as "any drop". It must be below the current USD price (else the API says 400).
 */
export function validateTargetPrice(
  value: string,
  currentPrice?: Money | null,
): { error: string; target: number | null } {
  const text = value.trim().replace(/^\$/, '');
  if (!text) return { error: 'Enter your target price.', target: null };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { error: 'Enter a price like 9.99 (up to 2 decimals).', target: null };
  const target = Number(text);
  if (!Number.isFinite(target) || target < PRICE_ALERT_LIMITS.targetMin) return { error: 'The target price must be at least $0.01.', target: null };
  const current = moneyAmount(currentPrice);
  const usd = !currentPrice?.currency || currentPrice.currency.toUpperCase() === 'USD';
  if (usd && current !== null && target >= current) {
    return { error: `Choose a price below the current $${current.toFixed(2)}.`, target: null };
  }
  return { error: '', target: Math.round(target * 100) / 100 };
}

export function priceAlertErrorMessage(err: unknown, action: 'create' | 'delete' | 'load'): string {
  const status = errorStatus(err);
  if (status === 401) return 'Please sign in to manage price alerts.';
  if (action === 'create') {
    if (status === 400) return errorMessage(err, 'Choose a target price below the current price.');
    if (status === 404) return 'This product option is no longer on sale.';
    if (status === 422) return `You already have ${PRICE_ALERT_LIMITS.activeMax} active price alerts. Delete one to add another.`;
    return errorMessage(err, 'Could not set the price alert. Please try again.');
  }
  if (action === 'delete') {
    if (status === 404) return 'That alert no longer exists.';
    return errorMessage(err, 'Could not delete the price alert. Please try again.');
  }
  return errorMessage(err, 'Unable to load your price alerts.');
}

export function formatAlertDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

export function isListedAlert(alert: PriceAlert): boolean {
  const s = String(alert.status || '').toUpperCase();
  return s === 'ACTIVE' || s === 'NOTIFIED';
}
