/**
 * Display currencies for the storefront.
 *
 * Every price the API returns is in the store's base currency (USD). These helpers
 * only change how an amount is shown: they read the API's Money object and return a
 * new value or a string, never writing back, so a price is never converted twice.
 * Orders are placed and charged in the amount's own currency (see formatCharge).
 */

export const BASE_CURRENCY = 'USD' as const;

/** Any API money object: Money, StoreSettingsMoney or the checkout and cart amounts. */
export interface MoneyInput {
  amount?: string | number | null;
  amountMinor?: number | null;
  currency?: string | null;
}

export type CurrencyCode = 'USD' | 'INR' | 'GBP' | 'EUR' | 'CAD' | 'AUD';

export interface CurrencyOption {
  code: CurrencyCode;
  /** Short symbol for the selector. */
  symbol: string;
  name: string;
  country: string;
  /** Locale for number formatting (grouping, symbol placement). */
  locale: string;
}

export const CURRENCIES: readonly CurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', country: 'United States', locale: 'en-US' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', country: 'India', locale: 'en-IN' },
  { code: 'GBP', symbol: '£', name: 'British Pound', country: 'United Kingdom', locale: 'en-GB' },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'European Union', locale: 'en-IE' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', country: 'Canada', locale: 'en-US' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', country: 'Australia', locale: 'en-US' },
];

export const CURRENCY_STORAGE_KEY = 'bb_currency';
export const RATES_CACHE_KEY = 'bb_exchange_rates';
/** How long fetched rates are reused before asking the source again. */
export const RATES_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

/** Units of each currency for one US dollar. */
export type ExchangeRates = Record<CurrencyCode, number>;

/**
 * Used when no rate source is configured or it cannot be reached. Approximate
 * reference rates: replace them through NEXT_PUBLIC_EXCHANGE_RATES (or a rate source
 * in NEXT_PUBLIC_EXCHANGE_RATES_URL) to keep displayed estimates current.
 */
export const FALLBACK_RATES: ExchangeRates = {
  USD: 1,
  INR: 88.5,
  GBP: 0.75,
  EUR: 0.86,
  CAD: 1.38,
  AUD: 1.52,
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCIES.some((c) => c.code === value);
}

export function currencyOption(code: CurrencyCode): CurrencyOption {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

function validRate(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Merges known, positive rates into the base set; USD is always 1. */
export function mergeRates(base: ExchangeRates, extra: Partial<Record<string, unknown>> | null | undefined): ExchangeRates {
  const next: ExchangeRates = { ...base };
  if (extra) {
    for (const option of CURRENCIES) {
      const rate = validRate(extra[option.code]);
      if (rate !== null) next[option.code] = rate;
    }
  }
  next.USD = 1;
  return next;
}

/** Fallback rates plus any build-time overrides from NEXT_PUBLIC_EXCHANGE_RATES ({"INR":88.5,...}). */
export function configuredRates(): ExchangeRates {
  const raw = process.env.NEXT_PUBLIC_EXCHANGE_RATES?.trim();
  if (!raw) return { ...FALLBACK_RATES };
  try {
    return mergeRates(FALLBACK_RATES, JSON.parse(raw));
  } catch {
    return { ...FALLBACK_RATES };
  }
}

/**
 * Reads USD-based rates from a rate source. Accepted shapes:
 * - { "INR": 88.5, ... } or { "rates": { "INR": 88.5, ... } } (common rate APIs)
 * - ExchangeRate[] or a page { content: ExchangeRate[] } (the shape of
 *   /api/v1/admin/exchange-rates: baseCurrency, quoteCurrency, rate, newest first)
 * Returns only the rates it found.
 */
export function parseRatesResponse(raw: unknown): Partial<Record<CurrencyCode, number>> {
  const found: Partial<Record<CurrencyCode, number>> = {};
  if (!raw || typeof raw !== 'object') return found;
  const record = raw as Record<string, unknown>;

  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(record.content)
      ? record.content
      : null;
  if (list) {
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const base = typeof item.baseCurrency === 'string' ? item.baseCurrency.toUpperCase() : BASE_CURRENCY;
      // The admin API stores USD→INR rates without a quote currency on older rows.
      const quote = typeof item.quoteCurrency === 'string' ? item.quoteCurrency.toUpperCase() : 'INR';
      const rate = validRate(item.rate);
      // Newest first: keep the first rate seen for each currency.
      if (base === BASE_CURRENCY && isCurrencyCode(quote) && rate !== null && found[quote] === undefined) {
        found[quote] = rate;
      }
    }
    return found;
  }

  const source = record.rates && typeof record.rates === 'object' ? (record.rates as Record<string, unknown>) : record;
  const sourceBase = typeof record.base === 'string' ? record.base : typeof record.base_code === 'string' ? record.base_code : BASE_CURRENCY;
  if (sourceBase.toUpperCase() !== BASE_CURRENCY) return found;
  for (const option of CURRENCIES) {
    const rate = validRate(source[option.code]);
    if (rate !== null) found[option.code] = rate;
  }
  return found;
}

/** The amount in minor units (cents), from amountMinor when present, otherwise amount. */
export function moneyMinorUnits(money?: MoneyInput | null): number | null {
  if (!money) return null;
  if (typeof money.amountMinor === 'number' && Number.isFinite(money.amountMinor)) return money.amountMinor;
  const n = Number(money.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/**
 * Converts an API amount into the display currency. Works from integer minor units and
 * rounds once, to the nearest minor unit, so no rounding error accumulates. Amounts in
 * a currency other than USD are converted through USD.
 */
export function convertMoney(
  money: MoneyInput | null | undefined,
  target: CurrencyCode,
  rates: ExchangeRates,
): { amount: number; currency: string } | null {
  const minor = moneyMinorUnits(money);
  if (minor === null || !money) return null;
  const source = (money.currency || BASE_CURRENCY).toUpperCase();
  if (source === target) return { amount: minor / 100, currency: source };
  // Unknown source currency: show it as it is rather than guess a rate.
  if (!isCurrencyCode(source)) return { amount: minor / 100, currency: source };
  const usdMinor = minor / rates[source];
  return { amount: Math.round(usdMinor * rates[target]) / 100, currency: target };
}

const formatters = new Map<string, Intl.NumberFormat>();

/** Formats a plain amount: $25.00, ₹2,100.00, £18.50, €21.25, CA$34.00, A$36.00. */
export function formatCurrencyAmount(amount: number, currency: string): string {
  const code = currency.toUpperCase();
  const locale = isCurrencyCode(code) ? currencyOption(code).locale : 'en-US';
  const key = `${locale}|${code}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      return `${code} ${amount.toFixed(2)}`;
    }
    formatters.set(key, formatter);
  }
  return formatter.format(amount);
}

/** An API amount in the display currency. Empty string when there is no amount. */
export function formatMoneyIn(
  money: MoneyInput | null | undefined,
  target: CurrencyCode,
  rates: ExchangeRates,
): string {
  const converted = convertMoney(money, target, rates);
  return converted ? formatCurrencyAmount(converted.amount, converted.currency) : '';
}

/** An API amount in its own currency: what the payment gateway charges. */
export function formatCharge(money?: MoneyInput | null): string {
  const minor = moneyMinorUnits(money);
  if (minor === null || !money) return '';
  return formatCurrencyAmount(minor / 100, money.currency || BASE_CURRENCY);
}
