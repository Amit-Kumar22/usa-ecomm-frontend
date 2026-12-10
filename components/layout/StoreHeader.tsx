'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Heart, MapPin, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { AuthNavbarLink } from '../auth/AuthNavbarLink';
import NotificationBell from '../notifications/NotificationBell';
import { publicCategoryService } from '../../services/public/public-category.service';
import { categoryHref, flattenCategories } from '../../lib/catalog';
import type { CategoryNode } from '../../types/category.types';

interface StoreHeaderProps {
  showSubNav?: boolean;
  showLocation?: boolean;
  initialQuery?: string;
  onSearchSubmit?: (q: string) => void;
}

export default function StoreHeader({
  showSubNav = true,
  showLocation = false,
  initialQuery = '',
  onSearchSubmit,
}: StoreHeaderProps) {
  const { count: cartCount } = useCart();
  const { requireAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setNavigationOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!navigationOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavigationOpen(false);
    };
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setNavigationOpen(false);
    };
    const desktopQuery = window.matchMedia('(min-width: 1025px)');
    window.addEventListener('keydown', closeOnEscape);
    desktopQuery.addEventListener('change', closeOnDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      desktopQuery.removeEventListener('change', closeOnDesktop);
    };
  }, [navigationOpen]);

  useEffect(() => {
    if (!showSubNav) return;
    let active = true;
    publicCategoryService.tree().then((tree) => {
      if (active) setCategories(Array.isArray(tree) ? tree : []);
    }).catch(() => {});
    return () => { active = false; };
  }, [showSubNav]);

  const categoryLink = (name: string) => {
    const match = flattenCategories(categories).find((category) =>
      category.name.trim().toLowerCase() === name.toLowerCase()
      || category.slug.trim().toLowerCase() === name.toLowerCase(),
    );
    return match ? categoryHref(match.slug) : `/shop?category=${encodeURIComponent(name.toLowerCase())}`;
  };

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
        <div className="announcement-inner">Handmade in Bihar, shipped to your door in the USA · Free shipping available</div>
      </div>
      <div className="topbar wrap">
        <Link href="/" className="brand" aria-label="Bihar Basket Home">
          <span className="brand-mark">BB</span>
          <strong>Bihari Bazaar</strong>
        </Link>

        {showSubNav && (
          <button
            type="button"
            className="mobile-menu"
            aria-label={navigationOpen ? 'Close main navigation' : 'Open main navigation'}
            aria-controls="store-main-navigation"
            aria-expanded={navigationOpen}
            onClick={() => setNavigationOpen((open) => !open)}
          >
            {navigationOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        )}

        {showSubNav && (
          <nav
            id="store-main-navigation"
            className={`nav${navigationOpen ? ' show' : ''}`}
            aria-label="Main navigation"
          >
            <button
              type="button"
              className="mobile-nav-close"
              onClick={() => setNavigationOpen(false)}
              aria-label="Close main navigation"
            >
              <X size={19} />
              <span>Close</span>
            </button>
            <div className="nav-inner">
              <div
                className="nav-links"
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('a')) setNavigationOpen(false);
                }}
              >
                <Link href="/shop">Shop all</Link>
                <Link href={categoryLink('Snacks')}>Snacks</Link>
                <Link href={categoryLink('Sweets')}>Sweets</Link>
                <Link href={categoryLink('Pickles')}>Pickles</Link>
                <Link href="/#story">Our story</Link>
              </div>
            </div>
          </nav>
        )}
        {navigationOpen && (
          <button
            type="button"
            className="mobile-nav-backdrop"
            aria-label="Close main navigation"
            tabIndex={-1}
            onClick={() => setNavigationOpen(false)}
          />
        )}

        {showLocation && (
          <button type="button" className="location">
            <MapPin size={16} />
            <span>
              <small>Deliver to</small>
              <b>United States</b>
            </span>
            <ChevronDown size={14} />
          </button>
        )}

        <form className="search" onSubmit={handleSearch}>
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search litti, thekua, khaja..."
            aria-label="Search authentic Bihari foods"
          />
          <kbd>⌘ K</kbd>
        </form>

        <div className="actions">
          <button
            type="button"
            aria-label="Wishlist"
            onClick={() => requireAuth(() => router.push('/account/wishlist'))}
          >
            <Heart size={20} />
            <span>Wishlist</span>
          </button>
          <NotificationBell />
          <AuthNavbarLink />
          <Link className="bag" href="/cart" aria-label="Shopping cart">
            <ShoppingBag size={21} />
            <i>{cartCount}</i>
            <span>Cart</span>
          </Link>
        </div>
      </div>

    </header>
  );
}
