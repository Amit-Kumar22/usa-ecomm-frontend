'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { NotificationProvider } from '../context/NotificationContext';
import { StockAlertProvider } from '../context/StockAlertContext';
import LoginModal from './auth/LoginModal';
import StoreFooter from './layout/StoreFooter';
import type { PublicPageSummary, PublicStoreInfo } from '../types/store.types';

interface ProvidersProps {
  children: React.ReactNode;
  initialPages?: PublicPageSummary[];
  initialStore?: PublicStoreInfo | null;
}

export default function Providers({
  children,
  initialPages,
  initialStore,
}: ProvidersProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPaymentRoute = pathname?.startsWith('/payment') ?? false;
  const isPublicInfoPage = pathname?.startsWith('/pages/') ?? false;
  const showStoreFooter = !isAdminRoute && !isAuthPage && !isPaymentRoute;
  const storefrontClassName = isAdminRoute
    ? undefined
    : `storefront-theme${isPaymentRoute ? ' payment-flow-theme' : ''}${isPublicInfoPage ? ' policy-pages-route' : ''}`;

  return (
    <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          <WishlistProvider>
            <StockAlertProvider>
            <div className={storefrontClassName}>
              {children}
              {showStoreFooter && (
                <StoreFooter
                  initialPages={initialPages}
                  initialStore={initialStore}
                />
              )}
              <LoginModal />
            </div>
            </StockAlertProvider>
          </WishlistProvider>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}
