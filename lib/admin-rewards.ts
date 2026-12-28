import type { Money } from '../types/category.types';
import type { CustomerRewards, RewardKind, RewardsSettingsRequest, RewardsSettingsView, RewardTransaction } from '../types/admin-rewards.types';
import { formatCharge } from './currency';
import { errorStatus } from './issues';

/** Limits from Swagger (schema RewardsSettings, RewardAdjustmentRequest). */
export const REWARDS_LIMITS = {
  earnMax: 1000,
  redeemPerDollarMin: 1,
  redeemPerDollarMax: 100000,
  maxRedeemPercentMax: 100,
  expireMin: 1,
  noteMax: 300,
} as const;

export const REWARD_REASON_LABELS: Record<string, string> = {
  EARNED: 'Earned on order',
  EARN_REVERSED: 'Earned points reversed',
  REDEEMED: 'Used at checkout',
  REDEMPTION_RETURNED: 'Returned after cancel/refund',
  EXPIRED: 'Expired',
  REFERRAL_REFERRER: 'Referral reward (referrer)',
  REFERRAL_REFEREE: 'Referral reward (friend)',
  ADMIN_ADJUSTMENT: 'Staff adjustment',
  GIFT_CARD: 'Gift card',
  RETURN_REFUND: 'Return refund',
};

export function reasonText(reason?: string | null): string {
  if (!reason) return '—';
  return REWARD_REASON_LABELS[String(reason).toUpperCase()] ?? String(reason).replace(/_/g, ' ').toLowerCase();
}

export function kindLabel(kind?: string | null): string {
  return String(kind || '').toUpperCase() === 'STORE_CREDIT' ? 'Store credit' : 'Points';
}

export function formatPoints(n?: number | null): string {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  return `${Number(n).toLocaleString('en-US')} pts`;
}

/** Signed display of a history line: points as "+250 pts", store credit (cents) as "+$12.99". */
export function transactionAmountText(t: RewardTransaction): { text: string; sign: 'plus' | 'minus' | 'zero' } {
  const raw = Number(t.amount);
  const sign = !Number.isFinite(raw) || raw === 0 ? 'zero' : raw > 0 ? 'plus' : 'minus';
  const prefix = sign === 'plus' ? '+' : sign === 'minus' ? '−' : '';
  if (String(t.kind).toUpperCase() === 'STORE_CREDIT') {
    const money = t.credit ? formatCharge({ ...t.credit, amountMinor: Math.abs(Number(t.credit.amountMinor ?? Math.round(Number(t.credit.amount) * 100))) }) : '';
    return { text: `${prefix}${money || (Number.isFinite(raw) ? `$${(Math.abs(raw) / 100).toFixed(2)}` : '—')}`, sign };
  }
  return { text: Number.isFinite(raw) ? `${prefix}${Math.abs(raw).toLocaleString('en-US')} pts` : '—', sign };
}

/** balanceAfter: points, or USD cents for store credit (Swagger: amounts are cents for STORE_CREDIT). */
export function balanceAfterText(t: RewardTransaction): string {
  const n = Number(t.balanceAfter);
  if (!Number.isFinite(n)) return '—';
  if (String(t.kind).toUpperCase() === 'STORE_CREDIT') {
    return formatCharge({ amount: (n / 100).toFixed(2), amountMinor: n, currency: t.credit?.currency || 'USD' });
  }
  return formatPoints(n);
}

/* ---------- Settings form ---------- */

export interface RewardsSettingsForm {
  pointsEnabled: boolean;
  earnPointsPerDollar: string;
  redeemPointsPerDollar: string;
  minRedeemPoints: string;
  maxRedeemPercent: string;
  neverExpire: boolean;
  expireAfterInactiveDays: string;
  storeCreditEnabled: boolean;
  referralEnabled: boolean;
  referrerRewardPoints: string;
  refereeRewardPoints: string;
  referralMinOrder: string;
  restoreOnFullRefund: boolean;
}

export type RewardsSettingsErrors = Partial<Record<keyof RewardsSettingsForm, string>>;

const num = (v?: number | null) => (v === null || v === undefined ? '' : String(v));

function moneyNumberText(m?: Money | null): string {
  if (!m) return '0';
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return (m.amountMinor / 100).toFixed(2);
  const n = Number(m.amount);
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

/** Form values from GET; every field is filled so a PUT keeps what was not touched. */
export function settingsToForm(s: RewardsSettingsView): RewardsSettingsForm {
  const expire = s.expireAfterInactiveDays;
  return {
    pointsEnabled: s.pointsEnabled === true,
    earnPointsPerDollar: num(s.earnPointsPerDollar ?? 0),
    redeemPointsPerDollar: num(s.redeemPointsPerDollar ?? 100),
    minRedeemPoints: num(s.minRedeemPoints ?? 0),
    maxRedeemPercent: num(s.maxRedeemPercent ?? 0),
    neverExpire: expire === null || expire === undefined,
    expireAfterInactiveDays: num(expire),
    storeCreditEnabled: s.storeCreditEnabled === true,
    referralEnabled: s.referralEnabled === true,
    referrerRewardPoints: num(s.referrerRewardPoints ?? 0),
    refereeRewardPoints: num(s.refereeRewardPoints ?? 0),
    referralMinOrder: moneyNumberText(s.referralMinOrder),
    restoreOnFullRefund: s.restoreOnFullRefund === true,
  };
}

function intField(text: string, min: number, max: number | null, errors: RewardsSettingsErrors, key: keyof RewardsSettingsForm): number {
  const t = text.trim();
  if (!/^\d+$/.test(t)) { errors[key] = 'Enter a whole number.'; return NaN; }
  const n = Number(t);
  if (n < min || (max !== null && n > max)) errors[key] = max === null ? `Use ${min} or more.` : `Use ${min}–${max.toLocaleString('en-US')}.`;
  return n;
}

export function buildRewardsSettingsRequest(f: RewardsSettingsForm): { errors: RewardsSettingsErrors; payload: RewardsSettingsRequest | null } {
  const errors: RewardsSettingsErrors = {};
  const earn = intField(f.earnPointsPerDollar, 0, REWARDS_LIMITS.earnMax, errors, 'earnPointsPerDollar');
  const redeem = intField(f.redeemPointsPerDollar, REWARDS_LIMITS.redeemPerDollarMin, REWARDS_LIMITS.redeemPerDollarMax, errors, 'redeemPointsPerDollar');
  const minRedeem = intField(f.minRedeemPoints, 0, null, errors, 'minRedeemPoints');
  const maxPct = intField(f.maxRedeemPercent, 0, REWARDS_LIMITS.maxRedeemPercentMax, errors, 'maxRedeemPercent');
  const expire = f.neverExpire ? null : intField(f.expireAfterInactiveDays, REWARDS_LIMITS.expireMin, null, errors, 'expireAfterInactiveDays');
  const referrer = intField(f.referrerRewardPoints, 0, null, errors, 'referrerRewardPoints');
  const referee = intField(f.refereeRewardPoints, 0, null, errors, 'refereeRewardPoints');
  const minOrderText = f.referralMinOrder.trim().replace(/^\$/, '');
  let minOrder = NaN;
  if (!/^\d+(\.\d{1,2})?$/.test(minOrderText)) errors.referralMinOrder = 'Enter an amount like 25 or 12.99.';
  else minOrder = Math.round(Number(minOrderText) * 100) / 100;

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  return {
    errors,
    payload: {
      pointsEnabled: f.pointsEnabled,
      earnPointsPerDollar: earn,
      redeemPointsPerDollar: redeem,
      minRedeemPoints: minRedeem,
      maxRedeemPercent: maxPct,
      expireAfterInactiveDays: expire,
      storeCreditEnabled: f.storeCreditEnabled,
      referralEnabled: f.referralEnabled,
      referrerRewardPoints: referrer,
      refereeRewardPoints: referee,
      referralMinOrder: minOrder,
      restoreOnFullRefund: f.restoreOnFullRefund,
    },
  };
}

/** Features being switched off by this save (confirmed before sending). */
export function featuresTurnedOff(before: RewardsSettingsView, after: RewardsSettingsRequest): string[] {
  const off: string[] = [];
  if (before.pointsEnabled === true && !after.pointsEnabled) off.push('loyalty points');
  if (before.storeCreditEnabled === true && !after.storeCreditEnabled) off.push('store credit');
  if (before.referralEnabled === true && !after.referralEnabled) off.push('referrals');
  return off;
}

/* ---------- Adjustment ---------- */

function moneyMinorOf(m?: Money | null): number | null {
  if (!m) return null;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const n = Number(m.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/**
 * Validates an adjustment and returns the signed amount for the API. POINTS must be whole; STORE_CREDIT
 * is USD with up to 2 decimals. A deduction larger than the known balance is refused before sending
 * (the API would answer 422).
 */
export function buildAdjustment(
  kind: RewardKind,
  direction: 'add' | 'deduct',
  amountText: string,
  note: string,
  rewards: CustomerRewards | null,
): { error: Partial<Record<'amount' | 'note', string>>; amount: number | null } {
  const error: Partial<Record<'amount' | 'note', string>> = {};
  const t = amountText.trim().replace(/^[$+]/, '');
  let value = NaN;
  if (kind === 'POINTS') {
    if (!/^\d+$/.test(t)) error.amount = 'Enter a whole number of points.';
    else value = Number(t);
  } else if (!/^\d+(\.\d{1,2})?$/.test(t)) {
    error.amount = 'Enter an amount like 25 or 9.99.';
  } else {
    value = Math.round(Number(t) * 100) / 100;
  }
  if (!error.amount && !(value > 0)) error.amount = 'The amount must be more than zero.';

  if (!error.amount && direction === 'deduct' && rewards) {
    if (kind === 'POINTS' && typeof rewards.pointsBalance === 'number' && value > rewards.pointsBalance) {
      error.amount = `The customer has only ${rewards.pointsBalance.toLocaleString('en-US')} points.`;
    }
    const creditMinor = moneyMinorOf(rewards.storeCreditBalance);
    if (kind === 'STORE_CREDIT' && creditMinor !== null && Math.round(value * 100) > creditMinor) {
      error.amount = `The customer has only ${formatCharge(rewards.storeCreditBalance)} store credit.`;
    }
  }

  const n = note.trim();
  if (!n) error.note = 'Add a note. The customer sees it.';
  else if (n.length > REWARDS_LIMITS.noteMax) error.note = `Use at most ${REWARDS_LIMITS.noteMax} characters.`;

  if (Object.keys(error).length > 0) return { error, amount: null };
  return { error, amount: direction === 'deduct' ? -value : value };
}

/* ---------- Errors ---------- */

export function adminRewardsError(err: unknown, fallback: string, context: 'customer' | 'settings' | 'adjust' | 'history' = 'customer'): string {
  const status = errorStatus(err);
  const detail = err instanceof Error ? err.message.trim() : '';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return context === 'settings' ? fallback : 'Customer not found.';
  if (status === 409) return detail || 'This balance changed meanwhile. Refresh and try again.';
  if (status === 422) return context === 'adjust' ? (detail || 'That would take the balance below zero.') : (detail || fallback);
  if (status === 400) return detail || (context === 'adjust' ? 'Points must be a whole, non-zero number.' : 'Please check the values and try again.');
  if (status !== undefined && status >= 500) return 'Something went wrong. Please try again later.';
  return detail || fallback;
}
