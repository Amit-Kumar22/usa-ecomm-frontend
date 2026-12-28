'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { publicSaleService } from '../services/public/public-sale.service';
import { errorMessage, errorStatus } from '../lib/issues';
import { nextSaleRefreshDelay, sameSaleData } from '../lib/sales';
import type { Sale } from '../types/sale.types';

/** Returning to the tab asks again only when the data is at least this old. */
const FOCUS_REFRESH_MS = 10_000;

/**
 * Keeps sale data in step with the admin panel: calls `refresh` when a countdown reaches zero (and
 * again until the API has moved the sale on), every minute while the page is visible, and when the
 * visitor comes back to the tab. One timer at a time; nothing runs while the tab is hidden.
 */
function useSaleRefresh(sales: Sale[], refresh: () => Promise<void>, enabled = true) {
  const salesRef = useRef(sales);
  salesRef.current = sales;

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let running = false;
    let timer: number | undefined;
    let last = Date.now();

    const schedule = () => {
      window.clearTimeout(timer);
      if (stopped || document.hidden) return;
      timer = window.setTimeout(() => void run(), nextSaleRefreshDelay(salesRef.current, Date.now()));
    };
    const run = async () => {
      if (running) return;
      running = true;
      window.clearTimeout(timer);
      try {
        await refresh();
      } finally {
        running = false;
        last = Date.now();
        // Let React commit the new data first, so the next delay is worked out from it.
        if (!stopped) timer = window.setTimeout(schedule, 0);
      }
    };
    const onReturn = () => {
      if (document.hidden) window.clearTimeout(timer);
      else if (Date.now() - last >= FOCUS_REFRESH_MS) void run();
      else if (!running) schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [enabled, refresh]);
}

/** Running and upcoming sales from GET /public/sales, kept up to date. Read them through context/SaleContext. */
export function useSalesFeed(enabled: boolean) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  const fetchSales = useCallback(async (quiet: boolean) => {
    const id = ++seq.current;
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const list = await publicSaleService.getPublicSales();
      if (id !== seq.current) return;
      setSales((prev) => (sameSaleData(prev, list) ? prev : list));
      setError('');
    } catch (err) {
      // A failed background refresh keeps what is on screen; the next one tries again.
      if (id === seq.current && !quiet) setError(errorMessage(err, 'Could not load sales. Please try again.'));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void fetchSales(false);
    return () => { seq.current += 1; };
  }, [enabled, fetchSales]);

  const refresh = useCallback(() => fetchSales(true), [fetchSales]);
  const reload = useCallback(() => fetchSales(false), [fetchSales]);
  useSaleRefresh(sales, refresh, enabled && !loading);

  return { sales, loading, error, reload };
}

/** One sale, starting from the server's copy. `gone`: the API no longer lists it (ended or stopped). */
export function useSale(initialSale: Sale) {
  const [sale, setSale] = useState<Sale>(initialSale);
  const [gone, setGone] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    setSale(initialSale);
    setGone(false);
    return () => { seq.current += 1; };
  }, [initialSale]);

  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const next = await publicSaleService.getPublicSaleBySlug(initialSale.slug);
      if (id !== seq.current || !next?.slug) return;
      setSale((prev) => (sameSaleData(prev, next) ? prev : next));
      setGone(false);
    } catch (err) {
      if (id === seq.current && errorStatus(err) === 404) setGone(true);
    }
  }, [initialSale.slug]);
  useSaleRefresh([sale], refresh, !gone);

  return { sale, gone };
}
