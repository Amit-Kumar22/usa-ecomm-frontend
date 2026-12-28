import type {
  AdminGiftCard,
  AdminGiftCardSettings,
  AdminGiftCardSettingsRequest,
  AdminGiftCardStatus,
  IssueGiftCardRequest,
} from '../types/admin-gift-card.types';
import { formatCurrencyAmount, moneyMinorUnits } from './currency';
import { errorStatus } from './issues';

/** Limits from Swagger (IssueGiftCardRequest, DisableGiftCardRequest, GiftCardSettingsRequest). */
export const GIFT_CARD_LIMITS = {
  issueMin: 1,
  issueMax: 10000,
  emailMax: 254,
  nameMax: 80,
  messageMax: 500,
  noteMax: 300,
  reasonMax: 300,
  presetsMax: 8,
} as const;

/* ---------- Status ---------- */

export function isExpiredCard(card: AdminGiftCard): boolean {
  return String(card.status || '').toUpperCase() === 'ACTIVE' && card.expired === true;
}

export function giftCardStatus(card: AdminGiftCard): AdminGiftCardStatus | string {
  return isExpiredCard(card) ? 'EXPIRED' : String(card.status || '').toUpperCase();
}

const STATUS_TONE: Record<string, { label: string; tone: string }> = {
  ACTIVE: { label: 'Active', tone: 'green' },
  REDEEMED: { label: 'Redeemed', tone: 'blue' },
  DISABLED: { label: 'Disabled', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
};
export function adminCardStatusInfo(card: AdminGiftCard) {
  const status = giftCardStatus(card);
  return STATUS_TONE[status] ?? { label: status || 'Unknown', tone: 'gray' };
}

/** Unused cards only: the stored status is still ACTIVE, expired or not. */
export const canDisableCard = (card: AdminGiftCard) => String(card.status || '').toUpperCase() === 'ACTIVE';
/** An unused card whose purchase is known. */
export const canRefundCard = (card: AdminGiftCard) => canDisableCard(card) && Boolean(card.purchaseId);

/** At most the last 4 characters, whatever the API sent. */
export function maskedCode(card: AdminGiftCard): string {
  const last4 = String(card.codeLast4 || '').slice(-4);
  return last4 ? `•••• ${last4}` : '—';
}

export function sourceText(source?: string | null): string {
  if (!source) return '—';
  const text = String(source).replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------- Values ---------- */

const usd = (amount: number) => formatCurrencyAmount(amount, 'USD');

/** USD with up to 2 decimals, or null. */
export function parseUsd(text: string): number | null {
  const t = text.trim().replace(/^\$/, '');
  return /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) / 100 : null;
}

const dollars = (minor: number | null) => (minor === null ? null : minor / 100);
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

/** Amount range for issuing: the settings, inside what the API accepts. */
export function issueRange(settings: AdminGiftCardSettings | null): { min: number; max: number } {
  const min = dollars(moneyMinorUnits(settings?.minAmount));
  const max = dollars(moneyMinorUnits(settings?.maxAmount));
  return {
    min: Math.max(GIFT_CARD_LIMITS.issueMin, min ?? GIFT_CARD_LIMITS.issueMin),
    max: Math.min(GIFT_CARD_LIMITS.issueMax, max ?? GIFT_CARD_LIMITS.issueMax),
  };
}

/* ---------- Issue form ---------- */

export interface IssueForm {
  amount: string;
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  message: string;
  note: string;
  /** yyyy-mm-dd, or empty for the settings' validity. */
  expiresOn: string;
  sendEmail: boolean;
}
export type IssueErrors = Partial<Record<keyof IssueForm, string>>;

export const EMPTY_ISSUE_FORM: IssueForm = {
  amount: '', recipientName: '', recipientEmail: '', senderName: '', message: '', note: '', expiresOn: '', sendEmail: false,
};

export function buildIssueRequest(form: IssueForm, range: { min: number; max: number }): { errors: IssueErrors; payload: IssueGiftCardRequest | null } {
  const errors: IssueErrors = {};
  const amount = parseUsd(form.amount);
  if (amount === null) errors.amount = 'Enter an amount like 25 or 49.99.';
  else if (amount < range.min || amount > range.max) errors.amount = `Use ${usd(range.min)} to ${usd(range.max)}.`;

  const email = form.recipientEmail.trim();
  if (email && !isEmail(email)) errors.recipientEmail = 'Enter a valid email address.';
  else if (!email && form.sendEmail) errors.recipientEmail = 'An email address is needed to send the card.';

  let expiresAt: string | undefined;
  if (form.expiresOn) {
    // Usable through the end of the chosen day, in the admin's time zone.
    const end = new Date(`${form.expiresOn}T23:59:59`);
    if (Number.isNaN(end.getTime())) errors.expiresOn = 'Choose a valid date.';
    else if (end.getTime() <= Date.now()) errors.expiresOn = 'Choose today or a later date.';
    else expiresAt = end.toISOString();
  }

  if (Object.keys(errors).length > 0 || amount === null) return { errors, payload: null };
  const text = (value: string) => value.trim() || undefined;
  return {
    errors,
    payload: {
      amount,
      expiresAt,
      message: text(form.message),
      note: text(form.note),
      recipientEmail: email || undefined,
      recipientName: text(form.recipientName),
      sendEmail: form.sendEmail,
      senderName: text(form.senderName),
    },
  };
}

/* ---------- Settings form ---------- */

export interface GiftCardSettingsForm {
  minAmount: string;
  maxAmount: string;
  presets: string[];
  purchaseEnabled: boolean;
  neverExpires: boolean;
  validityDays: string;
}
export type GiftCardSettingsErrors = Partial<Record<keyof GiftCardSettingsForm, string>>;

const amountText = (minor: number | null) => (minor === null ? '' : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

export function giftCardSettingsToForm(s: AdminGiftCardSettings): GiftCardSettingsForm {
  return {
    minAmount: amountText(moneyMinorUnits(s.minAmount)),
    maxAmount: amountText(moneyMinorUnits(s.maxAmount)),
    presets: (s.presetAmounts ?? []).map((preset) => amountText(moneyMinorUnits(preset))).filter(Boolean),
    purchaseEnabled: s.purchaseEnabled === true,
    neverExpires: s.validityDays == null,
    validityDays: s.validityDays == null ? '' : String(s.validityDays),
  };
}

export function buildGiftCardSettingsRequest(form: GiftCardSettingsForm): { errors: GiftCardSettingsErrors; payload: AdminGiftCardSettingsRequest | null } {
  const errors: GiftCardSettingsErrors = {};
  const min = parseUsd(form.minAmount);
  const max = parseUsd(form.maxAmount);
  if (min === null || min < 1) errors.minAmount = 'Enter $1 or more.';
  if (max === null || max < 1) errors.maxAmount = 'Enter $1 or more.';
  else if (min !== null && max < min) errors.maxAmount = 'The maximum must not be below the minimum.';

  const presets = form.presets.map(parseUsd);
  if (presets.length > GIFT_CARD_LIMITS.presetsMax) errors.presets = `Use at most ${GIFT_CARD_LIMITS.presetsMax} preset amounts.`;
  else if (presets.some((p) => p === null || p < 1)) errors.presets = 'Each preset must be $1 or more.';
  else if (new Set(presets).size !== presets.length) errors.presets = 'Each preset can be used once.';
  else if (min !== null && max !== null && presets.some((p) => p !== null && (p < min || p > max))) {
    errors.presets = `Presets must be between ${usd(min)} and ${usd(max)}, or customers cannot buy them.`;
  }

  let validityDays: number | null = null;
  if (!form.neverExpires) {
    if (/^[1-9]\d{0,4}$/.test(form.validityDays.trim())) validityDays = Number(form.validityDays);
    else errors.validityDays = 'Enter a whole number of days, 1 or more.';
  }

  if (Object.keys(errors).length > 0 || min === null || max === null) return { errors, payload: null };
  return {
    errors,
    payload: {
      maxAmount: max,
      minAmount: min,
      presetAmounts: presets.filter((p): p is number => p !== null).sort((a, b) => a - b),
      purchaseEnabled: form.purchaseEnabled,
      validityDays,
    },
  };
}

/* ---------- Errors ---------- */

type ErrorAction = 'load' | 'details' | 'issue' | 'disable' | 'refund' | 'settings' | 'saveSettings';

/** Our own words for every documented status; the server's text is never shown. */
export function adminGiftCardError(err: unknown, action: ErrorAction): string {
  const status = errorStatus(err);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do this. Gift cards are managed by ADMIN and SUPER_ADMIN.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  switch (action) {
    case 'issue':
      if (status === 400 || status === 422) return 'The gift card was not issued. Check the amount, email and expiry date, then try again.';
      // No answer or a server failure: the card may exist, and a retry would make a second one.
      if (status === undefined || status >= 500) return 'We could not confirm that the gift card was issued. Check the list before trying again, so it is not issued twice.';
      return 'The gift card was not issued. Please try again.';
    case 'disable':
      if (status === 400) return `Enter a reason of up to ${GIFT_CARD_LIMITS.reasonMax} characters.`;
      if (status === 404) return 'This gift card no longer exists.';
      if (status === 409) return 'This gift card has already been used or disabled.';
      return 'We could not confirm that the gift card was disabled. Refresh and check its status.';
    case 'refund':
      if (status === 404) return 'This gift card purchase was not found.';
      if (status === 409) return 'This purchase cannot be refunded: it was not paid, or the gift card has already been used.';
      if (status === 422) return 'PayPal refused the refund. Check the payment in your PayPal account.';
      return 'We could not confirm the refund. Check the card’s status and your PayPal account before trying again.';
    case 'details':
      return status === 404 ? 'This gift card no longer exists.' : 'The gift card could not be loaded. Please try again.';
    case 'saveSettings':
      if (status === 400 || status === 422) return 'The settings were not saved. Check the amounts and validity days.';
      if (status === 409) return 'The settings were changed by someone else. Refresh and try again.';
      return 'The settings could not be saved. Please try again.';
    case 'settings':
      return 'The gift card settings could not be loaded. Please try again.';
    default:
      return status === 400 ? 'This search or filter was not accepted. Change it and try again.' : 'Gift cards could not be loaded. Please try again.';
  }
}
