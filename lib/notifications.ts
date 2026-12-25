import {
  BadgeCheck,
  Bell,
  CircleAlert,
  CreditCard,
  Mail,
  MessageCircle,
  Package,
  PackageCheck,
  RotateCcw,
  ShoppingCart,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CustomerNotification, CustomerNotificationPage } from '../types/notification.types';

export type NotificationTone =
  | 'order'
  | 'payment'
  | 'delivery'
  | 'refund'
  | 'issue'
  | 'stock'
  | 'review'
  | 'account'
  | 'promo'
  | 'general';

interface NotificationVisual {
  icon: LucideIcon;
  tone: NotificationTone;
}

/**
 * Picks an icon from the notification's type, falling back to its reference
 * type. Matching is by keyword so new backend types still get a sensible icon.
 */
export function notificationVisual(
  type: string | null | undefined,
  referenceType?: string | null,
): NotificationVisual {
  const value = `${type ?? ''} ${referenceType ?? ''}`.trim().toUpperCase();
  const has = (...keys: string[]) => keys.some((key) => value.includes(key));

  if (has('REFUND', 'RETURN')) return { icon: RotateCcw, tone: 'refund' };
  if (has('PAYMENT', 'PAID', 'INVOICE', 'CHARGE')) return { icon: CreditCard, tone: 'payment' };
  if (has('SHIP', 'DELIVER', 'DISPATCH', 'TRANSIT', 'TRACK')) return { icon: Truck, tone: 'delivery' };
  if (has('STOCK', 'RESTOCK', 'AVAILABLE')) return { icon: PackageCheck, tone: 'stock' };
  if (has('SUBSCRIPTION', 'CART')) return { icon: ShoppingCart, tone: 'order' };
  if (has('QUESTION', 'ANSWER')) return { icon: MessageCircle, tone: 'review' };
  if (has('REVIEW', 'RATING')) return { icon: Star, tone: 'review' };
  if (has('ISSUE', 'REPORT', 'COMPLAINT', 'SUPPORT', 'TICKET')) return { icon: CircleAlert, tone: 'issue' };
  if (has('VERIFICATION', 'VERIFY')) return { icon: BadgeCheck, tone: 'account' };
  if (has('EMAIL', 'ACCOUNT', 'PASSWORD', 'PROFILE')) return { icon: Mail, tone: 'account' };
  if (has('PRICE', 'PROMO', 'MARKETING', 'OFFER', 'COUPON', 'SALE')) return { icon: Tag, tone: 'promo' };
  if (has('ORDER')) return { icon: Package, tone: 'order' };
  return { icon: Bell, tone: 'general' };
}

/** EMAIL_VERIFICATION → "Email verification". */
export function humanizeEnum(value: string | null | undefined): string {
  const text = value?.trim();
  if (!text) return '';
  const words = text.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export type NotificationDestination =
  | { kind: 'internal'; href: string }
  | { kind: 'external'; href: string };

/**
 * Resolves the backend-provided link. Same-origin and relative links stay in
 * the app; other http(s) links open in a new tab; anything else is ignored.
 */
export function resolveNotificationLink(
  link: string | null | undefined,
): NotificationDestination | null {
  const value = link?.trim();
  if (!value || typeof window === 'undefined') return null;

  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.origin === window.location.origin) {
      return { kind: 'internal', href: `${url.pathname}${url.search}${url.hash}` };
    }
    return { kind: 'external', href: url.toString() };
  } catch {
    return null;
  }
}

/**
 * Where a notification leads when clicked, in this order:
 * 1. SUBSCRIPTION_BOX (referenceType CART, referenceId null) always opens the cart.
 * 2. Otherwise the backend's link, under the rules of resolveNotificationLink.
 * Any other type, known or not, without a usable link has no destination: it is only shown.
 * No route is ever built from referenceId.
 */
export function notificationDestination(
  notification: Pick<CustomerNotification, 'type' | 'referenceType' | 'link'> & { template?: string | null },
): NotificationDestination | null {
  const type = String(notification.type ?? notification.template ?? '').trim().toUpperCase();
  const referenceType = String(notification.referenceType ?? '').trim().toUpperCase();
  if (type === 'SUBSCRIPTION_BOX' || (type === '' && referenceType === 'CART')) {
    return { kind: 'internal', href: '/cart' };
  }
  return resolveNotificationLink(notification.link);
}

export function formatRelativeTime(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 2) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(timestamp);
}

export function formatDateTime(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
}

export function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const { status } = error as { status?: unknown };
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function isNotificationPage(value: unknown): value is CustomerNotificationPage {
  if (!value || typeof value !== 'object') return false;
  const page = value as Partial<CustomerNotificationPage>;
  return Array.isArray(page.content)
    && Number.isInteger(page.page)
    && Number.isInteger(page.totalElements)
    && Number.isInteger(page.totalPages);
}

/** Latest first, regardless of the order the API returns. */
export function sortNewestFirst<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}
