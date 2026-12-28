'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { recentlyViewedService } from '../services/recently-viewed.service';
import { publicProductService } from '../services/public/public-product.service';
import { addGuestSlug, clearGuestSlugs, getGuestSlugs, removeGuestSlugs } from '../lib/recentlyViewedStorage';
import type { ApiError } from '../lib/api';
import type { ProductSummary } from '../types/product.types';

const GUEST = 'guest';

interface RecentlyViewedContextValue {
  /** Whose history this is; null until the session is known, and for staff. */
  owner: string | null;
  /** Newest first; null until the first load answers. */
  products: ProductSummary[] | null;
  failed: boolean;
  /** Loads the list. `currentSlug` is the product page's own product, which is not asked for. */
  load: (currentSlug?: string) => void;
  recordView: (slug: string) => void;
  /** Rejects when the server did not clear the history. */
  clear: () => Promise<void>;
}

const RecentlyViewedContext = createContext<RecentlyViewedContextValue | undefined>(undefined);

/** History is an extra, so failures never interrupt shopping; the details are for developers. */
function logFailure(action: string, error: unknown) {
  if (process.env.NODE_ENV !== 'development') return;
  const { status, message, details } = (error ?? {}) as Partial<ApiError>;
  console.warn(`Recently viewed: ${action} failed`, { status, message, details });
}

function usable(products: ProductSummary[]): ProductSummary[] {
  return products.filter((product) => product?.slug && product.name);
}

export function RecentlyViewedProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, user, isStaff, loading } = useAuth();
  // A renewed access token keeps the same owner, so it starts nothing again.
  const owner = loading || isStaff ? null : accessToken ? `user:${String(user?.id ?? user?.email ?? '')}` : GUEST;
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  const [state, setState] = useState<{ owner: string; products: ProductSummary[] | null; failed: boolean } | null>(null);
  const loadRef = useRef<{ key: string; stale: boolean } | null>(null);
  const syncedRef = useRef<string | null>(null);

  /** The customer's requests run one after another: sync, then record, then read. */
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const run = useCallback(<T,>(who: string, request: (token: string) => Promise<T>): Promise<T | undefined> => {
    const next = queueRef.current.then(() => {
      const token = tokenRef.current;
      // The customer signed out while this waited.
      return ownerRef.current === who && token ? request(token) : undefined;
    });
    queueRef.current = next.catch(() => undefined);
    return next;
  }, []);

  /**
   * Moves the guest list into the account, in one request per sign-in. The list is only
   * emptied once the API has it; after a failure the next page view tries again.
   */
  const syncGuestHistory = useCallback((who: string) => {
    if (syncedRef.current === who) return;
    syncedRef.current = who;
    const slugs = getGuestSlugs();
    if (slugs.length === 0) return;
    run(who, async (token) => {
      await recentlyViewedService.record(slugs, token);
      removeGuestSlugs(slugs);
    }).catch((error) => {
      if (syncedRef.current === who) syncedRef.current = null;
      logFailure('saving the guest history', error);
    });
  }, [run]);

  useEffect(() => {
    if (!owner || owner === GUEST) syncedRef.current = null;
    else syncGuestHistory(owner);
  }, [owner, syncGuestHistory]);

  const load = useCallback((currentSlug?: string) => {
    const who = ownerRef.current;
    if (!who) return;
    const slugs = who === GUEST ? getGuestSlugs().filter((slug) => slug !== currentSlug) : [];
    const key = who === GUEST ? `${GUEST}:${slugs.join(',')}` : who;
    if (loadRef.current?.key === key && !loadRef.current.stale) return;

    const entry = { key, stale: false };
    loadRef.current = entry;
    if (who !== GUEST) syncGuestHistory(who);
    else if (slugs.length === 0) {
      loadRef.current = null;
      setState({ owner: who, products: [], failed: false });
      return;
    }

    const request = who === GUEST
      ? publicProductService.bySlugs(slugs)
      : run(who, (token) => recentlyViewedService.list(token));
    request
      .then((products) => {
        // A newer load, or another session, has taken over.
        if (loadRef.current !== entry || !products) return;
        setState({ owner: who, products: usable(products), failed: false });
      })
      .catch((error) => {
        logFailure('loading', error);
        if (loadRef.current !== entry) return;
        setState((prev) => ({ owner: who, products: prev?.owner === who ? prev.products : null, failed: true }));
      })
      .finally(() => {
        if (loadRef.current === entry) loadRef.current = null;
      });
  }, [run, syncGuestHistory]);

  const recordView = useCallback((slug: string) => {
    const who = ownerRef.current;
    if (!who || !slug) return;
    if (who === GUEST) {
      addGuestSlug(slug);
      return;
    }
    syncGuestHistory(who);
    // A list already being fetched will not have this product.
    if (loadRef.current) loadRef.current.stale = true;
    run(who, (token) => recentlyViewedService.record([slug], token))
      .catch((error) => logFailure('recording a product', error));
  }, [run, syncGuestHistory]);

  const clear = useCallback(async () => {
    const who = ownerRef.current;
    if (!who) return;
    if (who !== GUEST) {
      try {
        await run(who, (token) => recentlyViewedService.clear(token));
      } catch (error) {
        logFailure('clearing', error);
        throw error;
      }
      if (ownerRef.current !== who) throw new Error('The session ended before the history was cleared.');
    }
    // For a customer this drops a guest list that could not be saved to the account yet.
    clearGuestSlugs();
    loadRef.current = null;
    setState({ owner: who, products: [], failed: false });
  }, [run]);

  const current = state?.owner === owner ? state : null;
  const value = useMemo<RecentlyViewedContextValue>(() => ({
    owner,
    products: current?.products ?? null,
    failed: current?.failed ?? false,
    load,
    recordView,
    clear,
  }), [owner, current, load, recordView, clear]);

  return <RecentlyViewedContext.Provider value={value}>{children}</RecentlyViewedContext.Provider>;
}

export function useRecentlyViewed() {
  const ctx = useContext(RecentlyViewedContext);
  if (!ctx) throw new Error('useRecentlyViewed must be used within RecentlyViewedProvider');
  return ctx;
}

/** Records a product page once per opening. Signing in on the page does not record it again: the sync has it. */
export function useRecordProductView(slug: string) {
  const { owner, recordView } = useRecentlyViewed();
  const recordedRef = useRef('');
  useEffect(() => {
    if (!owner || recordedRef.current === slug) return;
    recordedRef.current = slug;
    recordView(slug);
  }, [owner, slug, recordView]);
}
