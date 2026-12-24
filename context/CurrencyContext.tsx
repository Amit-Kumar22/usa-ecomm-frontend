'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildUrl } from '../lib/api';
import {
  BASE_CURRENCY,
  CURRENCY_STORAGE_KEY,
  RATES_CACHE_KEY,
  RATES_CACHE_TTL_MS,
  configuredRates,
  convertMoney,
  currencyOption,
  formatCharge,
  formatMoneyIn,
  isCurrencyCode,
  mergeRates,
  parseRatesResponse,
  type CurrencyCode,
  type CurrencyOption,
  type ExchangeRates,
  type MoneyInput,
} from '../lib/currency';

type MoneyLike = MoneyInput | null | undefined;

interface CurrencyContextValue {
  currency: CurrencyCode;
  option: CurrencyOption;
  rates: ExchangeRates;
  /** True when prices are shown in a currency other than the one orders are charged in. */
  isConverted: boolean;
  setCurrency: (code: CurrencyCode) => void;
  /** An API amount in the selected currency. Empty string when there is no amount. */
  format: (money: MoneyLike) => string;
  /** A plain USD number (e.g. a hard-coded threshold) in the selected currency. */
  formatUsd: (amount: number) => string;
  /** An API amount in its own currency: what the customer is charged. */
  formatCharge: (money: MoneyLike) => string;
  convert: (money: MoneyLike) => { amount: number; currency: string } | null;
}

const DEFAULT_RATES = configuredRates();

function buildValue(
  currency: CurrencyCode,
  rates: ExchangeRates,
  setCurrency: (code: CurrencyCode) => void,
): CurrencyContextValue {
  return {
    currency,
    option: currencyOption(currency),
    rates,
    isConverted: currency !== BASE_CURRENCY,
    setCurrency,
    format: (money) => formatMoneyIn(money, currency, rates),
    formatUsd: (amount) => formatMoneyIn({ amount: String(amount), amountMinor: Math.round(amount * 100), currency: BASE_CURRENCY }, currency, rates),
    formatCharge: (money) => formatCharge(money),
    convert: (money) => convertMoney(money, currency, rates),
  };
}

// Outside the storefront (admin area) prices stay in USD.
const CurrencyContext = createContext<CurrencyContextValue>(buildValue(BASE_CURRENCY, DEFAULT_RATES, () => {}));

function readStoredCurrency(): CurrencyCode | null {
  try {
    const stored = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return isCurrencyCode(stored) ? stored : null;
  } catch {
    return null;
  }
}

function readCachedRates(): { rates: Partial<Record<CurrencyCode, number>>; fresh: boolean } | null {
  try {
    const raw = localStorage.getItem(RATES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { rates?: Partial<Record<CurrencyCode, number>>; fetchedAt?: number };
    if (!parsed?.rates || typeof parsed.fetchedAt !== 'number') return null;
    return { rates: parsed.rates, fresh: Date.now() - parsed.fetchedAt < RATES_CACHE_TTL_MS };
  } catch {
    return null;
  }
}

/** Optional rate source; relative paths go to the backend (through the /api/v1 proxy). */
function ratesSourceUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_EXCHANGE_RATES_URL?.trim();
  if (!configured) return null;
  if (configured.startsWith('/')) return buildUrl(configured);
  try {
    const url = new URL(configured);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  // USD on the server and the first render, then the saved choice: avoids a hydration mismatch.
  const [currency, setCurrencyState] = useState<CurrencyCode>(BASE_CURRENCY);
  const [rates, setRates] = useState<ExchangeRates>(DEFAULT_RATES);

  useEffect(() => {
    const stored = readStoredCurrency();
    if (stored) setCurrencyState(stored);

    // Keep tabs in step when the currency changes in another one.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== CURRENCY_STORAGE_KEY) return;
      setCurrencyState(isCurrencyCode(event.newValue) ? event.newValue : BASE_CURRENCY);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const url = ratesSourceUrl();
    if (!url) return;
    const cached = readCachedRates();
    if (cached) setRates(mergeRates(DEFAULT_RATES, cached.rates));
    if (cached?.fresh) return;

    const controller = new AbortController();
    fetch(url, { cache: 'no-store', credentials: 'omit', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`Rates request failed (${res.status})`))))
      .then((data: unknown) => {
        const found = parseRatesResponse(data);
        if (Object.keys(found).length === 0) return;
        setRates(mergeRates(DEFAULT_RATES, found));
        try {
          localStorage.setItem(RATES_CACHE_KEY, JSON.stringify({ rates: found, fetchedAt: Date.now() }));
        } catch {
          // Storage full or blocked: the rates still apply for this visit.
        }
      })
      .catch(() => {
        // Keep the cached or configured fallback rates.
      });
    return () => controller.abort();
  }, []);

  const setCurrency = useCallback((code: CurrencyCode) => {
    if (!isCurrencyCode(code)) return;
    setCurrencyState(code);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, code);
    } catch {
      // Private mode: the choice lasts for this visit.
    }
  }, []);

  const value = useMemo(() => buildValue(currency, rates, setCurrency), [currency, rates, setCurrency]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}
