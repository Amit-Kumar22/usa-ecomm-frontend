'use client';

import { useCallback, useEffect, useState } from 'react';
import { priceAlertService } from '../services/price-alert.service';
import type { PriceAlert } from '../types/price-alert.types';
import { isListedAlert } from '../lib/price-alerts';

/**
 * The signed-in customer's alerts, read once (first 100, newest first) and shared by every product
 * page in the tab, so a page can show "alert set" for the chosen variant. Entries come only from
 * the API (the list, or a POST response); nothing is made up locally.
 */
const LOOKUP_SIZE = 100;
let cacheToken: string | null = null;
let cache: Map<string, PriceAlert> | null = null;
let inFlight: Promise<Map<string, PriceAlert>> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((fn) => fn());

function load(token: string, force = false): Promise<Map<string, PriceAlert>> {
  if (cacheToken !== token) { cache = null; inFlight = null; cacheToken = token; }
  if (!force && cache) return Promise.resolve(cache);
  if (!force && inFlight) return inFlight;
  const request = priceAlertService.getMyPriceAlerts({ page: 0, size: LOOKUP_SIZE }, token)
    .then((page) => {
      const map = new Map<string, PriceAlert>();
      // Newest first: keep the first (latest) alert seen for each variant.
      for (const alert of page?.content ?? []) {
        if (alert?.variantId && isListedAlert(alert) && !map.has(alert.variantId)) map.set(alert.variantId, alert);
      }
      if (cacheToken === token) { cache = map; emit(); }
      return map;
    })
    .finally(() => { if (inFlight === request) inFlight = null; });
  inFlight = request;
  return request;
}

/** Record the alert a POST returned (it replaces any older one for the variant). */
export function rememberPriceAlert(token: string, alert: PriceAlert) {
  if (!alert?.variantId || cacheToken !== token) return;
  const next = new Map(cache ?? []);
  if (isListedAlert(alert)) next.set(alert.variantId, alert);
  else next.delete(alert.variantId);
  cache = next;
  emit();
}

/** Forget a deleted alert. */
export function forgetPriceAlert(alertId: string) {
  if (!cache) return;
  const next = new Map(cache);
  next.forEach((alert, key) => { if (alert.alertId === alertId) next.delete(key); });
  cache = next;
  emit();
}

export function usePriceAlertForVariant(token: string | null, variantId: string | null) {
  const [, setVersion] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fn = () => setVersion((v) => v + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    setLoading(!cache || cacheToken !== token);
    load(token).catch(() => undefined).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token]);

  const refresh = useCallback(() => (token ? load(token, true).catch(() => undefined) : Promise.resolve(undefined)), [token]);

  const alert = token && cacheToken === token && variantId ? cache?.get(variantId) ?? null : null;
  return { alert, loading, refresh };
}
