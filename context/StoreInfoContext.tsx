'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getPublicStoreInfo } from '../services/public/public-store.service';
import type { PublicStoreInfo } from '../types/store.types';

/**
 * GET /api/v1/public/store (no sign-in): support contacts, minimum order value and the free
 * shipping threshold. Seeded with what the root layout already loaded, so it only asks the
 * API itself when that server-side request failed. null = not known (yet).
 */
const StoreInfoContext = createContext<PublicStoreInfo | null>(null);

export function StoreInfoProvider({
  initialStore,
  children,
}: {
  initialStore?: PublicStoreInfo | null;
  children: React.ReactNode;
}) {
  const [store, setStore] = useState<PublicStoreInfo | null>(initialStore ?? null);

  useEffect(() => {
    if (initialStore) {
      setStore(initialStore);
      return undefined;
    }
    let active = true;
    getPublicStoreInfo()
      .then((info) => { if (active) setStore(info); })
      .catch(() => { /* leave unknown: nothing store-specific is shown */ });
    return () => { active = false; };
  }, [initialStore]);

  return <StoreInfoContext.Provider value={store}>{children}</StoreInfoContext.Provider>;
}

export function useStoreInfo(): PublicStoreInfo | null {
  return useContext(StoreInfoContext);
}
