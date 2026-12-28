'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu } from 'lucide-react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import StoreHeader from '../../components/layout/StoreHeader';
import { useAuth } from '../../context/AuthContext';
import { useRewardsAvailability } from '../../hooks/use-rewards-availability';

const links = [
  { href: '/account/orders', label: 'My orders' },
  { href: '/account/preorders', label: 'My pre-orders' },
  { href: '/account/returns', label: 'Returns & refunds' },
  { href: '/account/profile', label: 'Profile & addresses' },
  { href: '/account/wishlist', label: 'Wishlist' },
  { href: '/account/stock-alerts', label: 'My stock alerts' },
  { href: '/account/price-alerts', label: 'My price alerts' },
  { href: '/account/reviews', label: 'My reviews' },
  { href: '/account/questions', label: 'My questions' },
  { href: '/account/subscriptions', label: 'My Subscriptions' },
  { href: '/account/gift-cards', label: 'Gift cards' },
  { href: '/account/notifications', label: 'Notifications' },
  { href: '/account/notification-preferences', label: 'Notification preferences' },
  { href: '/account/rewards', label: 'My Rewards' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { logout } = useAuth();
  // My Rewards is listed only while points or store credit is switched on.
  const rewardsShown = useRewardsAvailability();
  const navRef = React.useRef<HTMLElement>(null);
  // On narrow screens the menu is one scrolling row: bring the current page's tab into view.
  React.useEffect(() => {
    const centreActiveTab = () => {
      const nav = navRef.current;
      const active = nav?.querySelector<HTMLElement>('a.active');
      if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
      const offset = active.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset - (nav.clientWidth - active.offsetWidth) / 2;
    };
    // Once now and again after the page's content and fonts have laid out.
    centreActiveTab();
    const timer = window.setTimeout(centreActiveTab, 400);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  const isIssueReportPage = pathname.includes('/issues/new');
  const isNotificationsPage = pathname.startsWith('/account/notifications');
  const isOrderDetailsPage = pathname.startsWith('/account/orders/') && !isIssueReportPage;
  // On the Report-a-Problem page the account menu is a click-to-open dropdown so it never covers the form.
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuWrapRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { setMenuOpen(false); }, [pathname]);
  React.useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);
  const navLinks = (onSelect?: () => void) => (
    <>
      {links.filter((l) => l.href !== '/account/rewards' || rewardsShown === true || (rewardsShown === null && pathname.startsWith('/account/rewards'))).map((l) => (
        <Link
          key={l.href}
          href={l.href}
          onClick={onSelect}
          className={pathname === l.href || (l.href !== '/account' && pathname.startsWith(`${l.href}/`)) ? 'active' : ''}
        >
          {l.label}
        </Link>
      ))}
      <button className="account-nav-signout" type="button" onClick={() => { onSelect?.(); logout(); }}>Sign out</button>
    </>
  );
  return (
    <ProtectedRoute>
      <StoreHeader />
      <main className={`wrap account-shell ${pathname.startsWith('/account/orders') || pathname.startsWith('/account/reviews') || pathname.startsWith('/account/questions') || pathname.startsWith('/account/preorders') || pathname.startsWith('/account/stock-alerts') || isNotificationsPage ? 'orders-account-shell' : ''} ${isOrderDetailsPage ? 'order-detail-account-shell' : ''} ${pathname.startsWith('/account/profile') ? 'profile-account-shell' : ''} ${isIssueReportPage ? 'issue-report-account-shell' : ''} ${isNotificationsPage ? 'notifications-account-shell' : ''} ${pathname.startsWith('/account/wishlist') ? 'wishlist-account-shell' : ''}`}>
        {isIssueReportPage ? (
          <div className="account-menu-dropdown" ref={menuWrapRef}>
            <button
              type="button"
              className="account-menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="account-menu-panel"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Menu size={15} aria-hidden="true" /> Account menu
              <ChevronDown size={14} aria-hidden="true" className={menuOpen ? 'is-open' : ''} />
            </button>
            {menuOpen && (
              <nav className="account-menu-panel" id="account-menu-panel" aria-label="Account menu">
                {navLinks(() => setMenuOpen(false))}
              </nav>
            )}
          </div>
        ) : !isOrderDetailsPage && (
          <aside className="account-nav" ref={navRef}>
            {navLinks()}
          </aside>
        )}
        <div className="account-main">{children}</div>
      </main>
    </ProtectedRoute>
  );
}
