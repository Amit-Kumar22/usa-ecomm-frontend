'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { wishlistService } from '../services/wishlist.service';
import { tokenStorage } from '../lib/tokenStorage';
import type { WishlistEntry } from '../types/wishlist.types';

const DEFAULT_PAGE_SIZE = 20;

interface WishlistContextValue {
  entries: WishlistEntry[];
  ids: string[];
  count: number;
  loading: boolean;
  loadingMore: boolean;
  error: string;
  page: number;
  totalPages: number;
  totalElements: number;
  hasMore: boolean;
  isWishlisted: (productId?: string | null) => boolean;
  toggle: (productId?: string | null) => Promise<void>;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

function isUnauthorized(error: unknown): boolean {
  return Boolean(
    error
    && typeof error === 'object'
    && 'status' in error
    && (error as { status?: unknown }).status === 401,
  );
}

function entryProductId(entry: WishlistEntry): string | null {
  const id = entry.product?.publicId || entry.product?.slug;
  return id ?? null;
}

function mergeEntries(prev: WishlistEntry[], incoming: WishlistEntry[]): WishlistEntry[] {
  const seen = new Set<string>();
  for (const entry of prev) {
    const id = entryProductId(entry);
    if (id) seen.add(id);
  }
  const out = [...prev];
  for (const entry of incoming) {
    const id = entryProductId(entry);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(entry);
  }
  return out;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, requireAuth, logout } = useAuth();
  const { notify } = useCart();
  const [entries, setEntries] = useState<WishlistEntry[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    const next = entries
      .map((entry) => entryProductId(entry))
      .filter((id): id is string => !!id);
    setIds(next);
  }, [entries]);

  const refresh = useCallback(async () => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) {
      setEntries([]);
      setIds([]);
      setPage(0);
      setTotalPages(0);
      setTotalElements(0);
      setHasMore(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await wishlistService.get(token, 0, DEFAULT_PAGE_SIZE);
      const content = data?.content ?? [];
      setEntries(content);
      setPage(typeof data?.page === 'number' ? data.page : 0);
      setTotalPages(typeof data?.totalPages === 'number' ? data.totalPages : 0);
      setTotalElements(typeof data?.totalElements === 'number' ? data.totalElements : 0);
      setHasMore(
        (typeof data?.page === 'number' ? data.page : 0) + 1
          < (typeof data?.totalPages === 'number' ? data.totalPages : 0),
      );
    } catch (err: unknown) {
      if (isUnauthorized(err)) {
        setError('Please sign in again to view your wishlist.');
        logout();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load wishlist');
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, logout]);

  const loadMore = useCallback(async () => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) return;
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const data = await wishlistService.get(token, nextPage, DEFAULT_PAGE_SIZE);
      const content = data?.content ?? [];
      setEntries((prev) => mergeEntries(prev, content));
      const next = typeof data?.page === 'number' ? data.page : nextPage;
      setPage(next);
      setTotalPages(typeof data?.totalPages === 'number' ? data.totalPages : 0);
      setTotalElements(typeof data?.totalElements === 'number' ? data.totalElements : 0);
      setHasMore(
        next + 1 < (typeof data?.totalPages === 'number' ? data.totalPages : 0),
      );
    } catch (err: unknown) {
      if (isUnauthorized(err)) {
        setError('Please sign in again to view your wishlist.');
        logout();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load wishlist');
      }
    } finally {
      setLoadingMore(false);
    }
  }, [accessToken, page, hasMore, loadingMore, logout]);

  useEffect(() => {
    if (accessToken) void refresh();
    else {
      setEntries([]);
      setIds([]);
      setError('');
    }
  }, [accessToken, refresh]);

  const toggle = useCallback(async (productId?: string | null) => {
    if (!productId) return;
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) {
      requireAuth(() => {
        void toggle(productId);
      });
      return;
    }

    const exists = ids.includes(productId);

    if (exists) {
      setIds((prev) => prev.filter((id) => id !== productId));
      setEntries((prev) => prev.filter((entry) => entryProductId(entry) !== productId));
    } else {
      setIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
    }

    try {
      if (exists) {
        await wishlistService.remove(productId, token);
        notify('Removed from wishlist.');
      } else {
        await wishlistService.add(productId, token);
        notify('Added to wishlist.');
        void refresh();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Wishlist update failed');
      void refresh();
    }
  }, [accessToken, ids, requireAuth, notify, refresh]);

  const isWishlisted = useCallback(
    (productId?: string | null) => !!productId && ids.includes(productId),
    [ids],
  );

  const value = useMemo<WishlistContextValue>(() => ({
    entries,
    ids,
    count: ids.length,
    loading,
    loadingMore,
    error,
    page,
    totalPages,
    totalElements,
    hasMore,
    isWishlisted,
    toggle,
    refresh,
    loadMore,
  }), [entries, ids, loading, loadingMore, error, page, totalPages, totalElements, hasMore, isWishlisted, toggle, refresh, loadMore]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
