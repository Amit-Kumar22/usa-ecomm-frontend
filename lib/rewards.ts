import type { Money } from '../types/category.types';
import type { MyRewards, RewardKind, RewardTransaction } from '../types/rewards.types';
import { balanceAfterText, transactionAmountText } from './admin-rewards';
import { errorMessage, errorStatus } from './issues';

export { balanceAfterText, transactionAmountText };

/** ReferralRequest.code is at most 16 characters. */
export const REFERRAL_CODE_MAX = 16;

/* ---------- Visibility (only what the API says is switched on) ---------- */

export const pointsShown = (r?: MyRewards | null) => r?.pointsEnabled === true;
export const storeCreditShown = (r?: MyRewards | null) => r?.storeCreditEnabled === true;
export const referralShown = (r?: MyRewards | null) => r?.referral?.enabled === true;
/** The page and its menu link exist only while points or store credit is on. */
export const rewardsPageShown = (r?: MyRewards | null) => pointsShown(r) || storeCreditShown(r);
/** A friend's code can be used once, and not after joining with one. */
export const canApplyReferral = (r?: MyRewards | null) => referralShown(r) && r?.referral?.referred !== true;

/** History kinds the customer may filter by: only the switched-on features. */
export function historyKinds(r?: MyRewards | null): RewardKind[] {
  const kinds: RewardKind[] = [];
  if (pointsShown(r)) kinds.push('POINTS');
  if (storeCreditShown(r)) kinds.push('STORE_CREDIT');
  return kinds;
}

/* ---------- Display ---------- */

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function pointsText(n?: number | null): string {
  return isNum(n) ? `${n.toLocaleString('en-US')} ${n === 1 ? 'point' : 'points'}` : '—';
}

export function formatRewardDate(value?: string | null, withTime = false): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { year: 'numeric', month: 'long', day: 'numeric' });
}

/** "$1" as Money, to word the per-dollar rules in the store's USD. */
export const ONE_DOLLAR: Money = { amount: '1.00', amountMinor: 100, currency: 'USD' };

/** The expiry line under the balance: a date, "never" or nothing to say yet. */
export function pointsExpiryText(r: MyRewards): string {
  const date = formatRewardDate(r.pointsExpireAt);
  if (date) return `Expires on ${date}`;
  if (r.expireAfterInactiveDays === null || r.expireAfterInactiveDays === undefined) return 'Your points never expire';
  return '';
}

/** The store's rules, worded from the API's numbers; a rule that does not apply is left out. */
export function rewardRuleLines(r: MyRewards, money: (m: Money) => string): string[] {
  if (!pointsShown(r)) return [];
  const lines: string[] = [];
  const dollar = money(ONE_DOLLAR);
  if (isNum(r.earnPointsPerDollar) && r.earnPointsPerDollar > 0) {
    lines.push(`Earn ${pointsText(r.earnPointsPerDollar)} for every ${dollar} spent on products, once your order is delivered.`);
  }
  if (isNum(r.redeemPointsPerDollar) && r.redeemPointsPerDollar > 0) {
    lines.push(`${pointsText(r.redeemPointsPerDollar)} = ${dollar} off at checkout.`);
  }
  if (isNum(r.minRedeemPoints) && r.minRedeemPoints > 0) {
    lines.push(`Minimum redemption: ${pointsText(r.minRedeemPoints)}.`);
  }
  if (isNum(r.maxRedeemPercent) && r.maxRedeemPercent > 0) {
    lines.push(`Redeem up to ${r.maxRedeemPercent}% of an order's value.`);
  }
  lines.push(isNum(r.expireAfterInactiveDays)
    ? `Points expire after ${r.expireAfterInactiveDays.toLocaleString('en-US')} ${r.expireAfterInactiveDays === 1 ? 'day' : 'days'} without earning or using any.`
    : 'Your points never expire.');
  return lines;
}

/** Points still needed before any can be used, or 0. */
export function pointsToMinimum(r: MyRewards): number {
  if (!isNum(r.minRedeemPoints) || !isNum(r.pointsBalance)) return 0;
  return Math.max(0, r.minRedeemPoints - r.pointsBalance);
}

const CUSTOMER_REASON_LABELS: Record<string, string> = {
  EARNED: 'Earned on an order',
  EARN_REVERSED: 'Earned points reversed',
  REDEEMED: 'Used at checkout',
  REDEMPTION_RETURNED: 'Returned to you',
  EXPIRED: 'Expired',
  REFERRAL_REFERRER: 'Friend referral reward',
  REFERRAL_REFEREE: 'Welcome referral reward',
  ADMIN_ADJUSTMENT: 'Adjustment by our team',
  GIFT_CARD: 'Gift card redeemed',
  RETURN_REFUND: 'Return refund',
};

export function rewardReasonText(reason?: string | null): string {
  if (!reason) return '—';
  const key = String(reason).toUpperCase();
  return CUSTOMER_REASON_LABELS[key] ?? key.charAt(0) + key.slice(1).replace(/_/g, ' ').toLowerCase();
}

export function rewardKindText(kind?: string | null): string {
  return String(kind || '').toUpperCase() === 'STORE_CREDIT' ? 'Store credit' : 'Points';
}

export function transactionTone(t: RewardTransaction): 'plus' | 'minus' | 'zero' {
  return transactionAmountText(t).sign;
}

/* ---------- Referral code ---------- */

/** Codes are sent trimmed and upper-cased (the API's codes look like K7M2QX9A). */
export function normalizeReferralCode(text: string): string {
  return text.replace(/\s+/g, '').toUpperCase();
}

export function validateReferralCode(code: string, ownCode?: string | null): string {
  if (!code) return 'Enter your friend’s referral code.';
  if (code.length > REFERRAL_CODE_MAX) return `Referral codes are at most ${REFERRAL_CODE_MAX} characters.`;
  if (ownCode && code === normalizeReferralCode(ownCode)) return 'That is your own code. Enter a friend’s code instead.';
  return '';
}

export function referralErrorMessage(err: unknown): string {
  switch (errorStatus(err)) {
    case 400: return 'Invalid referral code. Please check the code and try again.';
    case 409: return 'You cannot apply a referral code because a referral has already been applied or an order has already been placed.';
    case 422: return errorMessage(err, 'Referrals are not available right now.');
    case 429: return 'Too many attempts. Please wait a moment and try again.';
    default: return errorMessage(err, 'We couldn’t apply that code. Please try again.');
  }
}

export function rewardsLoadErrorMessage(err: unknown, what: 'rewards' | 'history'): string {
  const status = errorStatus(err);
  if (status === 0 || status === undefined) {
    return what === 'history' ? 'We couldn’t load your rewards history. Check your connection and try again.' : 'We couldn’t load your rewards. Check your connection and try again.';
  }
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return errorMessage(err, what === 'history' ? 'We couldn’t load your rewards history.' : 'We couldn’t load your rewards.');
}

/* ---------- Clipboard ---------- */

/** Clipboard API first; a hidden textarea for browsers or contexts without it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea copy
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
