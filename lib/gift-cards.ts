import type { GiftCardPurchase } from '../types/gift-card.types';

export const GIFT_CARD_CODE_MAX = 40;

interface StatusInfo { label: string; tone: string }

const CARD_STATUS: Record<string, StatusInfo> = {
  ACTIVE: { label: 'Active', tone: 'green' },
  REDEEMED: { label: 'Redeemed', tone: 'gray' },
  DISABLED: { label: 'Disabled', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'saffron' },
};

const PURCHASE_STATUS: Record<string, StatusInfo> = {
  PENDING: { label: 'Pending', tone: 'saffron' },
  PAID: { label: 'Paid', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' },
  REFUNDED: { label: 'Refunded', tone: 'gray' },
};

/** The API's status as a badge; an unknown one is shown as it came. */
function statusInfo(map: Record<string, StatusInfo>, status?: string | null): StatusInfo {
  return map[String(status || '').toUpperCase()] ?? { label: status ? String(status) : 'Unknown', tone: 'gray' };
}
export const cardStatusInfo = (status?: string | null) => statusInfo(CARD_STATUS, status);
export const purchaseStatusInfo = (status?: string | null) => statusInfo(PURCHASE_STATUS, status);

/** PayPal's approval link exactly as the API sent it, or null when it is not a PayPal https address. */
export function paypalApproveUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && (host === 'paypal.com' || host.endsWith('.paypal.com')) ? value : null;
  } catch {
    return null;
  }
}

/** Where a pending purchase can still be paid; null for any other status or without a link. */
export function pendingApproveUrl(purchase: GiftCardPurchase): string | null {
  return String(purchase.status || '').toUpperCase() === 'PENDING' ? paypalApproveUrl(purchase.approveUrl) : null;
}

export function giftCardErrorStatus(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

/** The backend's own message when it sent one. */
export function giftCardErrorMessage(error: unknown, fallback: string): string {
  if (giftCardErrorStatus(error) === undefined && error instanceof TypeError) {
    return 'We could not reach the store. Check your connection and try again.';
  }
  return error instanceof Error && error.message.trim() ? error.message.trim() : fallback;
}

export const INVALID_CODE_MESSAGE = 'Invalid gift card code. Please check the code and try again.';

/** Message for a failed check or redeem (429 is shown by RateLimitNotice instead). */
export function giftCardCodeError(error: unknown, kind: 'check' | 'redeem'): string {
  switch (giftCardErrorStatus(error)) {
    case 400:
      return INVALID_CODE_MESSAGE;
    case 401:
      return 'Your session has ended. Please sign in again.';
    case 409:
      return 'This gift card has already been redeemed.';
    case 422: {
      // The API also answers 422 when store credit is switched off; its own text says so.
      const message = giftCardErrorMessage(error, '');
      return /store credit/i.test(message) ? message : 'This gift card has expired or is currently disabled.';
    }
    default:
      return giftCardErrorMessage(error, kind === 'check' ? 'This gift card could not be checked.' : 'This gift card could not be redeemed.');
  }
}

export function formatGiftCardDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
