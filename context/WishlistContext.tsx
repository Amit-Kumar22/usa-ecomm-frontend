'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { wishlistService } from '../services/wishlist.service';
import { tokenStorage } from '../lib/tokenStorage';
import type { WishlistEntry } from '../types/wishlist.types';

interface WishlistContextValue {
  entries: WishlistEntry[];
  ids: string[];
  count: number;
  loading: boolean;
  error: string;
  isWishlisted: (productId?: string | null) => boolean;
  toggle: (productId?: string | null) => Promise<void>;
  refresh: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, requireAuth } = useAuth();
  const { notify } = useCart();
  const [entries, setEntries] = useState<WishlistEntry[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const token = accessToken ?? tokenStorage.getAccess();
    if (!token) {
      setEntries([]);
      setIds([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await wishlistService.get(token, 0, 100);
      const content = data?.content ?? [];
      setEntries(content);
      setIds(content.map((entry) => entry.product.publicId).filter(Boolean));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load wishlist');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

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
      setEntries((prev) => prev.filter((entry) => entry.product.publicId !== productId));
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
    error,
    isWishlisted,
    toggle,
    refresh,
  }), [entries, ids, loading, error, isWishlisted, toggle, refresh]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
