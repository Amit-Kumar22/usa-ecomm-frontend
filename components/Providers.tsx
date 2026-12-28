'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { CurrencyProvider } from '../context/CurrencyContext';
import { StoreInfoProvider } from '../context/StoreInfoContext';
import { SaleProvider } from '../context/SaleContext';
import { WishlistProvider } from '../context/WishlistContext';
import { NotificationProvider } from '../context/NotificationContext';
import { StockAlertProvider } from '../context/StockAlertContext';
import { RecentlyViewedProvider } from '../context/RecentlyViewedContext';
import LoginModal from './auth/LoginModal';
import StorefrontGate from './auth/StorefrontGate';
import StoreFooter from './layout/StoreFooter';
import { isAdminPath } from '../lib/areaAccess';
import type { PublicPageSummary, PublicStoreInfo } from '../types/store.types';

interface ProvidersProps {
  children: React.ReactNode;
  initialPages?: PublicPageSummary[];
  initialStore?: PublicStoreInfo | null;
}

/** The customer website: shopping state and chrome that the admin panel never mounts. */
function Storefront({
  children,
  initialPages,
  initialStore,
}: ProvidersProps) {
  const pathname = usePathname();
  const { isStaff } = useAuth();
  const isAuthPage = ['/login', '/register', '/forgot-password', '/reset-password', '/accept-invite'].includes(pathname ?? '');
  const isPaymentRoute = pathname?.startsWith('/payment') ?? false;
  // These pages show no products to mark as on sale.
  const showsSales = !isStaff && !isAuthPage && !isPaymentRoute && !pathname?.startsWith('/checkout');
  const isPublicInfoPage = pathname?.startsWith('/pages/') ?? false;
  const showStoreFooter = !isStaff && !isAuthPage && !isPaymentRoute;

  return (
    <StorefrontGate>
      <StoreInfoProvider initialStore={initialStore}>
      <CurrencyProvider>
      <NotificationProvider>
        <CartProvider>
          <SaleProvider enabled={showsSales}>
          <WishlistProvider>
            <StockAlertProvider>
            <RecentlyViewedProvider>
              <div className={`storefront-theme${isPaymentRoute ? ' payment-flow-theme' : ''}${isPublicInfoPage ? ' policy-pages-route' : ''}`}>
                {children}
                {showStoreFooter && (
                  <StoreFooter
                    initialPages={initialPages}
                    initialStore={initialStore}
                  />
                )}
                <LoginModal />
              </div>
            </RecentlyViewedProvider>
            </StockAlertProvider>
          </WishlistProvider>
          </SaleProvider>
        </CartProvider>
      </NotificationProvider>
      </CurrencyProvider>
      </StoreInfoProvider>
    </StorefrontGate>
  );
}

export default function Providers({
  children,
  initialPages,
  initialStore,
}: ProvidersProps) {
  const pathname = usePathname();

  return (
    <AuthProvider>
      {isAdminPath(pathname)
        ? <div>{children}</div>
        : (
          <Storefront initialPages={initialPages} initialStore={initialStore}>
            {children}
          </Storefront>
        )}
    </AuthProvider>
  );
}
