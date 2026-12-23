import { hsCodeDigits } from './duties';
import type { DutyRate } from '../types/duties.types';

/**
 * The three central HS code classifications.
 *
 * The backend has no category-level HS code, so each classification is stored as one Customs
 * Duty Rate (GET/POST/PUT /api/v1/admin/duties/rates) whose `description` is the classification
 * label below. That rate holds the classification's HS code and duty %, and products in the
 * classification save that HS code in their own `hsCode` field (existing product API).
 */
export type HsClassificationKey = 'APPAREL' | 'READY_TO_EAT' | 'PACKAGED_FOOD';

export interface HsClassification {
  key: HsClassificationKey;
  /** Stored verbatim as the duty rate's description. */
  label: string;
  productType: 'FOOD' | 'APPAREL';
  hint: string;
}

export const HS_CLASSIFICATIONS: HsClassification[] = [
  {
    key: 'APPAREL',
    label: 'Apparel / Clothing',
    productType: 'APPAREL',
    hint: 'Kurti, saree, dress, T-shirt, shirt and all other clothing.',
  },
  {
    key: 'READY_TO_EAT',
    label: 'Ready-to-Eat Food',
    productType: 'FOOD',
    hint: 'Prepared food meant to be eaten immediately, e.g. Litti Chokha.',
  },
  {
    key: 'PACKAGED_FOOD',
    label: 'Packaged / Stored Food',
    productType: 'FOOD',
    hint: 'Shelf-stable food eaten later, e.g. biscuits, packaged snacks and sweets.',
  },
];

/** A product HS code (ProductRequest.hsCode) must be 6–10 digits, dots allowed. */
export const PRODUCT_HS_PATTERN = /^\d{4}\.?\d{2}(\.?\d{2}){0,2}$/;

export interface ResolvedClassification extends HsClassification {
  /** The duty rate holding this classification, or null when not configured yet. */
  rate: DutyRate | null;
  /** More than one duty rate carries this label: the admin must remove the extra ones. */
  conflicts: DutyRate[];
}

const normalizeLabel = (value?: string | null) => (value ?? '').trim().toLowerCase();

export function classificationForRate(rate: DutyRate): HsClassification | undefined {
  const label = normalizeLabel(rate.description);
  return HS_CLASSIFICATIONS.find((item) => normalizeLabel(item.label) === label);
}

export function resolveClassifications(rates: DutyRate[]): ResolvedClassification[] {
  return HS_CLASSIFICATIONS.map((item) => {
    const matches = rates.filter((rate) => normalizeLabel(rate.description) === normalizeLabel(item.label));
    return { ...item, rate: matches[0] ?? null, conflicts: matches.length > 1 ? matches : [] };
  });
}

/** The classification whose HS code equals this product HS code (dots ignored). */
export function classificationForHsCode(
  hsCode: string,
  resolved: ResolvedClassification[],
): ResolvedClassification | undefined {
  const digits = hsCodeDigits(hsCode);
  if (!digits) return undefined;
  return resolved.find((item) => item.rate && hsCodeDigits(item.rate.hsCode) === digits);
}

/** The rate the backend applies to a product HS code: the longest configured code that prefixes it. */
export function matchDutyRate(hsCode: string, rates: DutyRate[]): DutyRate | null {
  const digits = hsCodeDigits(hsCode);
  if (!digits) return null;
  let best: DutyRate | null = null;
  for (const rate of rates) {
    const rateDigits = hsCodeDigits(rate.hsCode);
    if (rateDigits && digits.startsWith(rateDigits) && (!best || rateDigits.length > hsCodeDigits(best.hsCode).length)) {
      best = rate;
    }
  }
  return best;
}
