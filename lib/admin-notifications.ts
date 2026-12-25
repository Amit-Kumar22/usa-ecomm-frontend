import type {
  AdminNotification,
  NotificationCategory,
  NotificationChannel,
  NotificationStatus,
  NotificationTemplate,
} from '../types/admin-notification.types';
import { isAdminRole } from './authHelpers';

export const NOTIFICATION_STATUSES: NotificationStatus[] = ['PENDING', 'SENDING', 'SENT', 'FAILED', 'SKIPPED'];
export const NOTIFICATION_CHANNELS: NotificationChannel[] = ['EMAIL', 'PUSH', 'SMS'];
export const NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  'EMAIL_VERIFICATION',
  'SIGN_IN_CODE',
  'GIFT_CARD',
  'RETURN_UPDATE',
  'SUBSCRIPTION_BOX',
  'WELCOME',
  'PASSWORD_RESET',
  'PASSWORD_CHANGED',
  'STAFF_INVITATION',
  'ORDER_CONFIRMED',
  'PAYMENT_FAILED',
  'ORDER_SHIPPED',
  'ORDER_OUT_FOR_DELIVERY',
  'ORDER_DELIVERED',
  'ORDER_CANCELLED',
  'REFUND_ISSUED',
  'ISSUE_UPDATE',
  'BACK_IN_STOCK',
  'PRICE_DROP',
  'REVIEW_APPROVED',
  'REVIEW_REJECTED',
  'QUESTION_ANSWERED',
  'ABANDONED_CART',
  'ORDER_REVIEW_ALERT',
  'INVENTORY_ALERT',
];

export function humanizeEnum(value?: string | null): string {
  if (!value) return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function statusClass(status?: NotificationStatus | null): string {
  return `notif-status is-${(status || 'unknown').toLowerCase()}`;
}

export function channelClass(channel?: NotificationChannel | null): string {
  return `notif-channel is-${(channel || 'unknown').toLowerCase()}`;
}

export function categoryLabel(category?: NotificationCategory | null): string {
  return humanizeEnum(category);
}

export function formatNotificationDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Retry is ADMIN / SUPER_ADMIN only (SUPPORT can view). */
export function canRetryNotifications(role: unknown): boolean {
  return isAdminRole(role);
}

/** The API marks which messages may be retried; only FAILED ones qualify. */
export function isRetryable(n: AdminNotification): boolean {
  return n.status === 'FAILED' && n.retryable === true;
}

export function notificationErrorMessage(err: unknown, action = 'load notifications'): string {
  const status = (err as { status?: number })?.status;
  const data = (err as { data?: unknown })?.data;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  if (code === 'NOTIFICATION_NOT_RETRYABLE') return 'This notification can’t be retried. Only failed messages that are marked retryable can be sent again.';
  if (code === 'ACCESS_DENIED') {
    return `Access denied: your role can’t ${action}.${action.includes('retry') ? ' Only Admin and Super Admin can retry notifications.' : ''}`;
  }
  if (code === 'RESOURCE_NOT_FOUND') return 'That notification was not found. It may have been removed.';
  if (status === 401) return 'Your admin session expired. Sign in again to continue.';
  if (status === 403) return `Your account does not have permission to ${action}.`;
  if (status === 404) return 'That notification no longer exists.';
  if (status === 409) return 'This notification can no longer be retried.';
  return err instanceof Error && err.message ? err.message : `Could not ${action}. Please try again.`;
}
