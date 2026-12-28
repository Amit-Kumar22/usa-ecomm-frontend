'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart, Search, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { AuthNavbarLink } from '../auth/AuthNavbarLink';
import NotificationBell from '../notifications/NotificationBell';
import CurrencySelector from './CurrencySelector';
import { useCurrency } from '../../context/CurrencyContext';
import { useStoreInfo } from '../../context/StoreInfoContext';
import { isAdminPath } from '../../lib/areaAccess';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';

interface StoreHeaderProps {
  showSubNav?: boolean;
  showLocation?: boolean;
  initialQuery?: string;
  onSearchSubmit?: (q: string) => void;
}

/** Customer navigation. Never shown to admin accounts or inside the admin area. */
export default function StoreHeader(props: StoreHeaderProps) {
  const { isStaff } = useAuth();
  const pathname = usePathname();
  if (isStaff || isAdminPath(pathname)) return null;
  return <StoreHeaderContent {...props} />;
}

function StoreHeaderContent({
  initialQuery = '',
  onSearchSubmit,
}: StoreHeaderProps) {
  const { count: cartCount } = useCart();
  const { available: hasSubscriptions } = useSubscriptionPlans();
  const { format } = useCurrency();
  const store = useStoreInfo();
  const freeShippingFrom = store?.freeShippingThreshold ? format(store.freeShippingThreshold) : '';
  const { requireAuth, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    } else if (trimmed) {
      router.push(`/shop?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/shop');
    }
  };

  return (
    <header className={`site-header${pathname === '/account/notifications' ? ' notifications-route' : ''}`}>
      <div className="announcement-bar">
        <div className="announcement-inner">
          <span>✦ Authentic Flavours of Bihar, Delivered Across the USA ✦</span>
          {freeShippingFrom && <span className="announcement-extra">Free Shipping on Orders Over {freeShippingFrom}</span>}
        </div>
      </div>

      <div className="topbar wrap">
        <Link href="/" className="brand" aria-label="Bihar Basket Home">
          <span className="brand-logo" aria-hidden>
            <img className="brand-logo-image" src="/logo.jpeg" alt="" />
          </span>
          <span className="brand-wordmark">
            <strong>Bihar Basket</strong>
            <small>Authentic Flavours of Bihar</small>
          </span>
        </Link>

        <form className="search" onSubmit={handleSearch}>
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for thekua, khaja..."
            aria-label="Search authentic Bihari foods"
          />
        </form>

        <div className="actions">
          <Link className="nav-shop-all" href="/shop">Shop All</Link>
          {hasSubscriptions && <Link className="nav-shop-all nav-subscriptions" href={SUBSCRIPTIONS_PATH}>Subscription Boxes</Link>}
          <CurrencySelector />
          <button type="button" className="action-icon" aria-label="Wishlist" onClick={() => requireAuth(() => router.push('/account/wishlist'))}>
            <Heart size={18} />
            <span>Wishlist</span>
          </button>
          <NotificationBell />
          {isAuthenticated ? <AuthNavbarLink /> : (
            <div className="navbar-auth-actions">
              <button type="button" className="account-link action-icon" aria-label="Account" onClick={() => router.push('/login')}>
                <User size={18} />
                <span>Account</span>
              </button>
            </div>
          )}
          <Link className="bag action-icon" href="/cart" aria-label="Shopping cart">
            <span className="bag-icon-wrap">
              <ShoppingBag size={18} />
              <i>{cartCount}</i>
            </span>
            <span className="bag-label">Cart</span>
          </Link>
        </div>
      </div>
      {/* Toran of mango leaves and marigolds hung along the bottom of the header. */}
      <div className="header-ornament header-toran" aria-hidden>
        <span />
      </div>
    </header>
  );
}
