'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { NotificationProvider } from '../context/NotificationContext';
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
  const showStoreFooter = !isAdminRoute && pathname !== '/login';

  return (
    <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          <WishlistProvider>
            <div className={isAdminRoute ? undefined : 'storefront-theme'}>
              {children}
              {showStoreFooter && (
                <StoreFooter
                  initialPages={initialPages}
                  initialStore={initialStore}
                />
              )}
              <LoginModal />
            </div>
          </WishlistProvider>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}
