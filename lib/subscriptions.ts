import { errorMessage, errorStatus } from './issues';
import type { SubscriptionAction, SubscriptionBox } from '../types/subscription.types';

export const SUBSCRIPTIONS_PATH = '/subscription-boxes';

export function planHref(slug: string): string {
  return `${SUBSCRIPTIONS_PATH}/${encodeURIComponent(slug)}`;
}

export function intervalLabel(days?: number | null): string {
  if (!days || days < 1) return '';
  if (days === 7) return 'Every week';
  if (days % 7 === 0 && days <= 28) return `Every ${days / 7} weeks`;
  return days === 1 ? 'Every day' : `Every ${days} days`;
}

/** A short name for the rhythm, for badges. */
export function subscriptionBadge(days?: number | null): string {
  if (days === 7) return 'Weekly Subscription';
  return days && days >= 28 && days <= 31 ? 'Monthly Subscription' : 'Subscription Box';
}

/** 10 → "10", 12.5 → "12.5"; empty when there is no discount. */
export function planDiscount(percent?: number | null): string {
  return typeof percent === 'number' && percent > 0 ? String(Number(percent.toFixed(2))) : '';
}

/** A date-only value (yyyy-MM-dd) is a calendar day: it is never moved by the visitor's time zone. */
export function formatDay(value?: string | null): string {
  if (!value) return '';
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dayOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', ...(dayOnly ? { timeZone: 'UTC' } : {}),
  }).format(date);
}

/** The visitor's calendar day as yyyy-MM-dd, `offset` days from today. */
export function localDay(offset = 0): string {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

export function subscriptionStatusInfo(status?: string | null): { label: string; tone: string } {
  switch (String(status || '').toUpperCase()) {
    case 'ACTIVE': return { label: 'Active', tone: 'green' };
    case 'PAUSED': return { label: 'Paused', tone: 'saffron' };
    case 'CANCELLED': return { label: 'Cancelled', tone: 'gray' };
    default: return { label: status ? String(status) : 'Unknown', tone: 'gray' };
  }
}

/**
 * ordered: an order used this box's coupon. ready: the coupon can still be used. expired: it no longer
 * can. no-coupon: the plan has no discount, so the box was only added to the cart.
 */
export type BoxState = 'ordered' | 'ready' | 'expired' | 'no-coupon';

export function boxState(box: SubscriptionBox): BoxState {
  if (box.orderNumber) return 'ordered';
  if (!box.couponCode) return 'no-coupon';
  return box.couponValidUntil && box.couponValidUntil < localDay() ? 'expired' : 'ready';
}

const OFFLINE = 'We could not reach the store. Check your connection and try again.';

/** The backend's own text for a 4xx; server faults and network errors get a plain sentence. */
export function subscriptionError(error: unknown, fallback: string): string {
  const status = errorStatus(error);
  if (status === undefined) return error instanceof TypeError ? OFFLINE : errorMessage(error, fallback);
  if (status === 401) return 'Your session has ended. Please sign in again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  return status >= 500 ? fallback : errorMessage(error, fallback);
}

export function subscribeError(error: unknown): string {
  switch (errorStatus(error)) {
    case 404: return 'This plan is no longer offered. Please choose another box.';
    case 409: return 'You have reached the limit of active subscriptions. Cancel one in My Subscriptions before starting another.';
    case 422: return 'Subscriptions are currently unavailable. Please check back later.';
    default: return subscriptionError(error, 'Your subscription could not be started. Please try again.');
  }
}

export function subscriptionActionError(error: unknown, action: SubscriptionAction): string {
  switch (errorStatus(error)) {
    case 404: return 'This subscription was not found.';
    case 409: return action === 'cancel' ? 'This subscription is already cancelled.' : 'This subscription has been cancelled, so it can’t be changed.';
    case 422: return action === 'resume' ? 'This plan isn’t offered right now, so it can’t be resumed.' : subscriptionError(error, 'This can’t be done right now.');
    default: return subscriptionError(error, 'Your subscription could not be changed. Please try again.');
  }
}
