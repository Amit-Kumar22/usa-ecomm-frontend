'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import LoginModal from './auth/LoginModal';
import StoreFooter from './layout/StoreFooter';

export default function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;

  return (
    <AuthProvider>
      <CartProvider>
        <WishlistProvider>
          <div className={isAdminRoute ? undefined : 'storefront-theme'}>
            {children}
            {!isAdminRoute && <StoreFooter />}
            <LoginModal />
          </div>
        </WishlistProvider>
      </CartProvider>
    </AuthProvider>
  );
}
