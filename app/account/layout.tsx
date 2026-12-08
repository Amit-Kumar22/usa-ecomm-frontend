'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import StoreHeader from '../../components/layout/StoreHeader';

const links = [
  { href: '/account', label: 'My Account' },
  { href: '/account/profile', label: 'Personal Information' },
  { href: '/account/privacy', label: 'Privacy & Security' },
  { href: '/account/security', label: 'Security' },
  { href: '/account/addresses', label: 'Saved Addresses' },
  { href: '/account/orders', label: 'My Orders' },
  { href: '/account/wishlist', label: 'Wishlist' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ProtectedRoute>
      <StoreHeader />
      <main className="wrap account-shell">
        <aside className="account-nav">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={pathname === l.href || (l.href !== '/account' && pathname.startsWith(`${l.href}/`)) ? 'active' : ''}
            >
              {l.label}
            </Link>
          ))}
        </aside>
        <div className="account-main">{children}</div>
      </main>
    </ProtectedRoute>
  );
}
