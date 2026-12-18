'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import StoreHeader from '../../components/layout/StoreHeader';
import { useAuth } from '../../context/AuthContext';

const links = [
  { href: '/account/orders', label: 'My orders' },
  { href: '/account/profile', label: 'Profile & addresses' },
  { href: '/account/wishlist', label: 'Wishlist' },
  { href: '/account/stock-alerts', label: 'My stock alerts' },
  { href: '/account/reviews', label: 'My reviews' },
  { href: '/account/notifications', label: 'Notifications' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const isIssueReportPage = pathname.includes('/issues/new');
  const isNotificationsPage = pathname.startsWith('/account/notifications');
  const isOrderDetailsPage = pathname.startsWith('/account/orders/') && !isIssueReportPage;
  return (
    <ProtectedRoute>
      <StoreHeader />
      <main className={`wrap account-shell ${pathname.startsWith('/account/orders') || pathname.startsWith('/account/reviews') || pathname.startsWith('/account/stock-alerts') || isNotificationsPage ? 'orders-account-shell' : ''} ${isOrderDetailsPage ? 'order-detail-account-shell' : ''} ${pathname.startsWith('/account/profile') ? 'profile-account-shell' : ''} ${isIssueReportPage ? 'issue-report-account-shell' : ''} ${isNotificationsPage ? 'notifications-account-shell' : ''}`}>
        {!isOrderDetailsPage && (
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
            <button className="account-nav-signout" type="button" onClick={logout}>Sign out</button>
          </aside>
        )}
        <div className="account-main">{children}</div>
      </main>
    </ProtectedRoute>
  );
}
