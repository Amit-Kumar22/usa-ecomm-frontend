import type { Money } from '../types/category.types';
import type {
  CustomsFeeConfig,
  DutyRate,
  DutyRateRequest,
  SalesTaxRule,
  SalesTaxRuleRequest,
} from '../types/duties.types';

export const US_STATES: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
];

const US_STATE_MAP = new Map(US_STATES.map((state) => [state.code, state.name]));

export function isValidStateCode(value: string): boolean {
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) && US_STATE_MAP.has(code);
}

export function stateName(code: string): string {
  return US_STATE_MAP.get(code.trim().toUpperCase()) ?? '';
}

export function formatTaxRate(value?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 1000) / 1000;
  const fixed = rounded.toFixed(3);
  if (!fixed.includes('.')) return fixed;
  return fixed.replace(/0+$/, '').replace(/\.$/, '');
}

export interface RateValidation {
  value?: number;
  error?: string;
}

export function validateTaxRate(input: string): RateValidation {
  const trimmed = input.trim();
  if (!trimmed) return { error: 'Tax rate is required.' };
  if (!/^\d+(\.\d{1,3})?$/.test(trimmed)) {
    return { error: 'Enter a valid rate with up to 3 decimal places (e.g. 6.625).' };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { error: 'Enter a valid numeric tax rate.' };
  }
  if (value < 0) {
    return { error: 'Tax rate cannot be negative.' };
  }
  if (value > 30) {
    return { error: 'Tax rate cannot exceed 30%.' };
  }
  return { value: Math.round(value * 1000) / 1000 };
}

export function buildSalesTaxRuleRequest(
  rate: number,
  dutiesTaxable: boolean,
  shippingTaxable: boolean,
  enabled: boolean,
): SalesTaxRuleRequest {
  return {
    dutiesTaxable,
    enabled,
    ratePercent: rate,
    shippingTaxable,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function toStringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeMoney(value: unknown): Money | null {
  if (!isRecord(value)) return null;

  const amountRaw = value.amount;
  const amountString =
    typeof amountRaw === 'string'
      ? amountRaw
      : typeof amountRaw === 'number' && Number.isFinite(amountRaw)
        ? String(amountRaw)
        : undefined;
  const minorRaw = value.amountMinor;
  const minor =
    typeof minorRaw === 'number' && Number.isFinite(minorRaw) ? minorRaw : undefined;
  const currency = toStringValue(value.currency) ?? 'USD';

  if (amountString === undefined && minor === undefined) return null;

  const numericAmount = amountString !== undefined ? Number(amountString) : NaN;
  const amountMinor =
    minor ?? (Number.isFinite(numericAmount) ? Math.round(numericAmount * 100) : 0);
  const amount =
    amountString ?? (Number.isFinite(amountMinor) ? (amountMinor / 100).toFixed(2) : '0');

  return { amount, amountMinor, currency };
}

export function normalizeCustomsFee(raw: unknown): CustomsFeeConfig {
  const source = Array.isArray(raw) ? raw.find((item) => isRecord(item)) ?? null : raw;

  if (!isRecord(source)) {
    return { configured: false, fee: null };
  }

  const fee = normalizeMoney(source.fee ?? source.customsFee);
  const ratePercent = toNumber(source.ratePercent);
  const enabled = toBoolean(source.enabled);
  const stateCode = toStringValue(source.stateCode)?.toUpperCase();
  const updatedAt = toStringValue(source.updatedAt) ?? null;

  // The backend's `configured` flag is authoritative: a fee object can be present
  // while configured=false, and checkout stays blocked until it is true.
  const configuredFlag = toBoolean(source.configured);
  return {
    configured: configuredFlag ?? (fee !== null || ratePercent !== undefined || enabled !== undefined),
    fee,
    enabled,
    ratePercent,
    dutiesTaxable: toBoolean(source.dutiesTaxable),
    shippingTaxable: toBoolean(source.shippingTaxable),
    stateCode,
    updatedAt,
  };
}

export function normalizeSalesTaxRule(raw: unknown): SalesTaxRule | null {
  if (!isRecord(raw)) return null;
  const stateCode = toStringValue(raw.stateCode)?.toUpperCase();
  if (!stateCode) return null;

  return {
    stateCode,
    ratePercent: toNumber(raw.ratePercent) ?? 0,
    dutiesTaxable: toBoolean(raw.dutiesTaxable) ?? false,
    shippingTaxable: toBoolean(raw.shippingTaxable) ?? false,
    enabled: toBoolean(raw.enabled) ?? false,
    updatedAt: toStringValue(raw.updatedAt) ?? null,
  };
}

export function normalizeSalesTaxRules(raw: unknown): SalesTaxRule[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (isRecord(raw)) {
    if (Array.isArray(raw.data)) list = raw.data;
    else if (Array.isArray(raw.content)) list = raw.content;
  }

  const rules: SalesTaxRule[] = [];
  for (const item of list) {
    const rule = normalizeSalesTaxRule(item);
    if (rule) rules.push(rule);
  }
  return rules;
}

export function averageTaxRate(rules: SalesTaxRule[]): number | null {
  if (rules.length === 0) return null;
  const total = rules.reduce((sum, rule) => sum + (Number.isFinite(rule.ratePercent) ? rule.ratePercent : 0), 0);
  return total / rules.length;
}

/* ---------- Customs duty rates (by HS code) ---------- */

/** Backend pattern for DutyRateRequest.hsCode: 4, 6, 8 or 10 digits, dots optional. */
const HS_CODE_PATTERN = /^\d{4}(\.?\d{2}){0,3}$/;
export const MAX_DUTY_RATE_PERCENT = 500;
export const MAX_DUTY_DESCRIPTION_LENGTH = 255;

export function validateHsCode(input: string): { value?: string; error?: string } {
  const value = input.trim();
  if (!value) return { error: 'HS code is required.' };
  if (!HS_CODE_PATTERN.test(value)) {
    return { error: 'Enter 4, 6, 8 or 10 digits, e.g. 1905 or 1905.90 (dots are optional).' };
  }
  return { value };
}

export function validateDutyRate(input: string): RateValidation {
  const trimmed = input.trim();
  if (!trimmed) return { error: 'Duty rate is required. Enter 0 for duty-free goods.' };
  if (!/^\d+(\.\d{1,3})?$/.test(trimmed)) {
    return { error: 'Enter a valid rate with up to 3 decimal places (e.g. 12.5).' };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return { error: 'Duty rate cannot be negative.' };
  if (value > MAX_DUTY_RATE_PERCENT) return { error: `Duty rate cannot exceed ${MAX_DUTY_RATE_PERCENT}%.` };
  return { value: Math.round(value * 1000) / 1000 };
}

/** Digits only, for comparing HS codes written with or without dots. */
export function hsCodeDigits(code: string): string {
  return code.replace(/\D/g, '');
}

/** "190590" -> "1905.90" for display; other shapes are shown as stored. */
export function formatHsCode(code: string): string {
  const digits = hsCodeDigits(code);
  if (!/^\d{4}(\d{2}){0,3}$/.test(digits)) return code;
  if (digits.length === 4) return digits;
  return `${digits.slice(0, 4)}.${(digits.slice(4).match(/.{2}/g) ?? []).join('.')}`;
}

export function buildDutyRateRequest(hsCode: string, ratePercent: number, description: string): DutyRateRequest {
  const request: DutyRateRequest = { hsCode, ratePercent };
  const trimmed = description.trim();
  if (trimmed) request.description = trimmed;
  return request;
}

export function normalizeDutyRate(raw: unknown): DutyRate | null {
  if (!isRecord(raw)) return null;
  const publicId = toStringValue(raw.publicId);
  const hsCode = toStringValue(raw.hsCode);
  if (!publicId || !hsCode) return null;
  return {
    publicId,
    hsCode,
    ratePercent: toNumber(raw.ratePercent) ?? 0,
    description: toStringValue(raw.description) ?? null,
    updatedAt: toStringValue(raw.updatedAt) ?? null,
  };
}

export function normalizeDutyRates(raw: unknown): DutyRate[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) list = raw;
  else if (isRecord(raw)) {
    if (Array.isArray(raw.data)) list = raw.data;
    else if (Array.isArray(raw.content)) list = raw.content;
  }
  return list.map(normalizeDutyRate).filter((rate): rate is DutyRate => rate !== null);
}

/** Readable message for duty rate API failures (400, 403, 404, 409 DUTY_RATE_ALREADY_EXISTS, 5xx). */
export function dutyRateErrorMessage(error: unknown, fallback: string): string {
  const status = error && typeof error === 'object' ? (error as { status?: number }).status : undefined;
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  const code = isRecord(data) ? String(data.errorCode ?? data.code ?? data.error ?? '').toUpperCase() : '';
  const message = error instanceof Error && error.message ? error.message : '';
  if (code === 'DUTY_RATE_ALREADY_EXISTS' || status === 409) {
    return 'A duty rate for this HS code already exists. Edit the existing rate instead.';
  }
  switch (status) {
    case 400:
      return message || 'The duty rate is not valid. Check the HS code and rate.';
    case 403:
      return 'Only ADMIN or SUPER_ADMIN can change customs duty rates.';
    case 404:
      return 'This duty rate no longer exists. The list has been refreshed.';
    default:
      if (status && status >= 500) return 'The server could not save the duty rate. Please try again.';
      return message || fallback;
  }
}
