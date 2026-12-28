'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { useSalesFeed } from '../hooks/use-sales';
import { runningSalesByProduct } from '../lib/sales';
import type { Sale } from '../types/sale.types';

type SaleContextValue = ReturnType<typeof useSalesFeed> & { byProduct: Map<string, Sale> };

const SaleContext = createContext<SaleContextValue | null>(null);

/** One copy of GET /public/sales for the whole storefront. `enabled` is off where no products are shown. */
export function SaleProvider({ children, enabled = true }: { children: React.ReactNode; enabled?: boolean }) {
  const { sales, loading, error, reload } = useSalesFeed(enabled);
  const value = useMemo(
    () => ({ sales, loading, error, reload, byProduct: runningSalesByProduct(sales) }),
    [sales, loading, error, reload],
  );
  return <SaleContext.Provider value={value}>{children}</SaleContext.Provider>;
}

/** Running and upcoming sales, kept up to date. */
export function useSales(): SaleContextValue {
  const value = useContext(SaleContext);
  if (!value) throw new Error('useSales must be used within SaleProvider');
  return value;
}

/** The running sale a product is in, or null. Its prices already come reduced from the product API. */
export function useProductSale(productId: string | null | undefined): Sale | null {
  const { byProduct } = useSales();
  return (productId && byProduct.get(productId)) || null;
}
