import type { Money } from '../types/category.types';
import type {
  ShippingServiceLevel,
  ShippingSlab,
  ShippingZone,
  ShippingZoneFormValues,
  ShippingZoneRate,
  ShippingZoneRequest,
} from '../types/shipping.types';
import { formatMoney, moneyMinor } from './payments';
import { stateName, US_STATES } from './duties';

export { formatMoney, moneyMinor, stateName, US_STATES };

export const SHIPPING_SERVICE_LEVELS: readonly ShippingServiceLevel[] = ['STANDARD', 'EXPRESS'];

export const SERVICE_LEVEL_LABELS: Record<ShippingServiceLevel, string> = {
  STANDARD: 'Standard Delivery',
  EXPRESS: 'Express Delivery',
};

export const SERVICE_LEVEL_SHORT_LABELS: Record<ShippingServiceLevel, string> = {
  STANDARD: 'Standard',
  EXPRESS: 'Express',
};

export const MAX_RATE_SLABS = 100;
export const MAX_SLAB_WEIGHT_G = 1000000;

export function normalizeZoneCode(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeStateCode(value: string): string {
  return value.trim().toUpperCase();
}

export function validateZoneCode(value: string): string | null {
  const code = normalizeZoneCode(value);
  if (!code) return 'Zone code is required.';
  if (!/^[A-Z0-9][A-Z0-9-]{1,31}$/.test(code)) {
    return 'Use 2–32 uppercase letters, numbers or hyphens, starting with a letter or number.';
  }
  return null;
}

export function validateZoneForm(values: ShippingZoneFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = values.name.trim();
  const codeError = validateZoneCode(values.code);

  if (!name) errors.name = 'Zone name is required.';
  else if (name.length > 120) errors.name = 'Zone name cannot exceed 120 characters.';

  if (codeError) errors.code = codeError;

  if (!Array.isArray(values.states)) {
    errors.states = 'Select at least one valid state.';
  } else {
    const normalized = values.states.map(normalizeStateCode);
    if (normalized.some((state) => !/^[A-Z]{2}$/.test(state))) {
      errors.states = 'Every assigned state must be a valid two-letter code.';
    }
    if (new Set(normalized).size !== normalized.length) {
      errors.states = 'Duplicate states are not allowed.';
    }
    if (normalized.length > 60) {
      errors.states = 'A zone cannot contain more than 60 states.';
    }
  }

  return errors;
}

export function toZoneRequest(values: ShippingZoneFormValues): ShippingZoneRequest {
  return {
    active: values.active,
    code: normalizeZoneCode(values.code),
    name: values.name.trim(),
    states: Array.from(new Set(values.states.map(normalizeStateCode))).sort(),
  };
}

export function ratesForService(
  zone: Pick<ShippingZone, 'rates'>,
  serviceLevel: ShippingServiceLevel,
): ShippingZoneRate[] {
  return (zone.rates ?? [])
    .filter((rate) => rate.serviceLevel === serviceLevel)
    .sort((a, b) => a.upToWeightG - b.upToWeightG);
}

export function hasConfiguredRates(
  zone: Pick<ShippingZone, 'rates'>,
  serviceLevel: ShippingServiceLevel,
): boolean {
  return ratesForService(zone, serviceLevel).length > 0;
}

export function rateSummary(
  zone: Pick<ShippingZone, 'rates'>,
  serviceLevel: ShippingServiceLevel,
): string {
  const rates = ratesForService(zone, serviceLevel);
  if (rates.length === 0) return 'Not configured';
  const basePrice = rates[0]?.price;
  const base = formatMoney(basePrice);
  return rates.length === 1 ? base : `From ${base} · ${rates.length} slabs`;
}

export function rateRange(
  zone: Pick<ShippingZone, 'rates'>,
  serviceLevel: ShippingServiceLevel,
): { count: number; min: Money | null; max: Money | null } {
  const rates = ratesForService(zone, serviceLevel);
  if (rates.length === 0) return { count: 0, min: null, max: null };
  const sortedByPrice = [...rates].sort((a, b) => moneyMinor(a.price) - moneyMinor(b.price));
  return {
    count: rates.length,
    min: sortedByPrice[0]?.price ?? null,
    max: sortedByPrice[sortedByPrice.length - 1]?.price ?? null,
  };
}

export function formatWeightGrams(value?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1000 && value % 1000 === 0) return `${value / 1000} kg`;
  return `${value} g`;
}

export function weightToKg(value?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const kg = value / 1000;
  return kg.toFixed(kg % 1 === 0 ? 0 : 2);
}

export function slugToRateLevel(value: string | null | undefined): ShippingServiceLevel {
  return value === 'EXPRESS' ? 'EXPRESS' : 'STANDARD';
}

export function sortStateCodes(states: string[]): string[] {
  return Array.from(new Set(states.map(normalizeStateCode))).sort();
}

export function stateLabel(code: string): string {
  const normalized = normalizeStateCode(code);
  return stateName(normalized) || normalized || '—';
}

export function stateSummary(states: string[]): string {
  if (states.length === 0) return 'No states assigned';
  return states.map(stateLabel).join(', ');
}

export function rateDraftPrice(rate: ShippingZoneRate): string {
  const amount = rate.price?.amount;
  if (typeof amount === 'string' && amount.trim()) return amount.trim();
  if (typeof rate.price?.amountMinor === 'number') {
    return (rate.price.amountMinor / 100).toFixed(2);
  }
  return '';
}

export function rateDraftFromRate(rate: ShippingZoneRate, id: string) {
  return {
    id,
    price: rateDraftPrice(rate),
    weight: String(rate.upToWeightG ?? ''),
  };
}

export function validateSlabWeight(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Weight is required.';
  if (!/^\d+$/.test(trimmed)) return 'Use positive whole grams.';
  const weight = Number(trimmed);
  if (!Number.isFinite(weight) || weight < 1) return 'Weight must be at least 1 g.';
  if (weight > MAX_SLAB_WEIGHT_G) return `Weight cannot exceed ${MAX_SLAB_WEIGHT_G} g.`;
  return null;
}

export function validateSlabPrice(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Price is required.';
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return 'Enter a non-negative USD price with up to 2 decimals.';
  }
  const price = Number(trimmed);
  if (!Number.isFinite(price) || price < 0) return 'Price cannot be negative.';
  return null;
}

export function toShippingSlabs(
  slabs: Array<{ price: string; weight: string }>,
): ShippingSlab[] {
  return slabs
    .map((slab) => ({
      price: Math.round(Number(slab.price) * 100) / 100,
      upToWeightG: Number(slab.weight),
    }))
    .sort((a, b) => a.upToWeightG - b.upToWeightG);
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof (error as { status?: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }
  return undefined;
}
