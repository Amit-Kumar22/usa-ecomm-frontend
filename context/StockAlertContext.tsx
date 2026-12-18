'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { stockAlertService } from '../services/stock-alert.service';
import { tokenStorage } from '../lib/tokenStorage';
import type { ApiError } from '../lib/api';
import type { StockAlert } from '../types/stock-alert.types';

/** The backend caps active alerts at 50, so a few pages of 100 always cover them. */
const LOOKUP_PAGE_SIZE = 100;
const LOOKUP_MAX_PAGES = 5;
/** An alert the POST returns that is older than this was already there. */
const EXISTING_ALERT_AGE_MS = 30_000;

export type SubscribeOutcome =
  | { kind: 'created'; alert: StockAlert }
  | { kind: 'existing'; alert: StockAlert }
  /** The variant is purchasable again (409 VARIANT_IN_STOCK). */
  | { kind: 'in-stock'; message: string }
  | { kind: 'error'; message: string };

interface StockAlertContextValue {
  /** True once the customer's active alerts are known. */
  ready: boolean;
  activeAlertFor: (variantId?: string | null) => StockAlert | null;
  ensureLoaded: () => Promise<void>;
  subscribe: (variantId: string) => Promise<SubscribeOutcome>;
  cancel: (alert: Pick<StockAlert, 'alertId' | 'variantId'>) => Promise<void>;
}

function errorStatus(error: unknown): number | undefined {
  return error && typeof error === 'object' && 'status' in error
    ? (error as ApiError).status
    : undefined;
}

function errorCode(error: unknown): string {
  const data = (error as ApiError | undefined)?.data;
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;
  return String(d.code ?? d.errorCode ?? d.error ?? '').toUpperCase();
}

export function subscribeErrorMessage(error: unknown): string {
  const status = errorStatus(error);
  const code = errorCode(error);
  if (status === 409 || code.includes('VARIANT_IN_STOCK')) {
    return 'Good news: this item is back in stock. You can add it to your cart now.';
  }
  if (status === 422 || code.includes('STOCK_ALERT_LIMIT')) {
    return 'You have reached the limit of 50 active stock alerts. Cancel one from My Stock Alerts to add another.';
  }
  if (status === 404) return 'This item is no longer available for alerts.';
  if (status === 401) return 'Please sign in again to set up stock alerts.';
  return error instanceof Error && error.message ? error.message : 'We could not set up the alert. Please try again.';
}

const StockAlertContext = createContext<StockAlertContextValue | undefined>(undefined);

export function StockAlertProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, logout } = useAuth();
  const [byVariant, setByVariantState] = useState<Record<string, StockAlert>>({});
  // Mirrors byVariant so subscribe() sees alerts loaded while it was awaiting.
  const byVariantRef = useRef<Record<string, StockAlert>>({});
  const setByVariant = useCallback((
    next: Record<string, StockAlert> | ((prev: Record<string, StockAlert>) => Record<string, StockAlert>),
  ) => {
    const value = typeof next === 'function' ? next(byVariantRef.current) : next;
    byVariantRef.current = value;
    setByVariantState(value);
  }, []);
  const [ready, setReady] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const loadedFor = useRef<string | null>(null);

  // Forget everything when the customer signs out.
  useEffect(() => {
    if (accessToken) return;
    setByVariant({});
    setReady(false);
    loadedFor.current = null;
    inFlight.current = null;
  }, [accessToken, setByVariant]);

  const ensureLoaded = useCallback(async () => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) return;
    if (loadedFor.current === token) return;
    if (inFlight.current) return inFlight.current;

    inFlight.current = (async () => {
      try {
        const active: Record<string, StockAlert> = {};
        for (let page = 0; page < LOOKUP_MAX_PAGES; page += 1) {
          const data = await stockAlertService.list(token, page, LOOKUP_PAGE_SIZE);
          for (const alert of data?.content ?? []) {
            if (alert.status === 'ACTIVE' && alert.variantId && !active[alert.variantId]) {
              active[alert.variantId] = alert;
            }
          }
          if (page + 1 >= (data?.totalPages ?? 0)) break;
        }
        setByVariant(active);
        loadedFor.current = token;
        setReady(true);
      } catch (error) {
        if (errorStatus(error) === 401) logout();
        // Otherwise the lookup is best-effort: subscribing still works, and the
        // backend never creates a duplicate alert for the same variant.
      } finally {
        inFlight.current = null;
      }
    })();
    return inFlight.current;
  }, [accessToken, logout, setByVariant]);

  const activeAlertFor = useCallback(
    (variantId?: string | null) => (variantId ? byVariant[variantId] ?? null : null),
    [byVariant],
  );

  const subscribe = useCallback(async (variantId: string): Promise<SubscribeOutcome> => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) return { kind: 'error', message: 'Please sign in to set up stock alerts.' };

    await ensureLoaded();
    const known = byVariantRef.current[variantId];
    if (known) return { kind: 'existing', alert: known };

    const startedAt = Date.now();
    try {
      const alert = await stockAlertService.create(variantId, token);
      const createdAt = Date.parse(alert?.createdAt ?? '');
      const existed = Number.isFinite(createdAt) && createdAt < startedAt - EXISTING_ALERT_AGE_MS;
      if (alert?.variantId) {
        setByVariant((prev) => ({ ...prev, [alert.variantId]: alert }));
      }
      return { kind: existed ? 'existing' : 'created', alert };
    } catch (error) {
      const status = errorStatus(error);
      if (status === 401) {
        logout();
        return { kind: 'error', message: subscribeErrorMessage(error) };
      }
      if (status === 409 || errorCode(error).includes('VARIANT_IN_STOCK')) {
        return { kind: 'in-stock', message: subscribeErrorMessage(error) };
      }
      return { kind: 'error', message: subscribeErrorMessage(error) };
    }
  }, [accessToken, ensureLoaded, logout, setByVariant]);

  const cancel = useCallback(async (alert: Pick<StockAlert, 'alertId' | 'variantId'>) => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) throw new Error('Please sign in to manage your stock alerts.');
    try {
      await stockAlertService.remove(alert.alertId, token);
    } catch (error) {
      if (errorStatus(error) === 401) logout();
      throw error;
    }
    setByVariant((prev) => {
      if (prev[alert.variantId]?.alertId !== alert.alertId) return prev;
      const next = { ...prev };
      delete next[alert.variantId];
      return next;
    });
  }, [accessToken, logout, setByVariant]);

  const value = useMemo<StockAlertContextValue>(
    () => ({ ready, activeAlertFor, ensureLoaded, subscribe, cancel }),
    [ready, activeAlertFor, ensureLoaded, subscribe, cancel],
  );

  return <StockAlertContext.Provider value={value}>{children}</StockAlertContext.Provider>;
}

export function useStockAlerts() {
  const ctx = useContext(StockAlertContext);
  if (!ctx) throw new Error('useStockAlerts must be used within StockAlertProvider');
  return ctx;
}
