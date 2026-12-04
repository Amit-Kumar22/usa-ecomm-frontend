'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Heart, MapPin, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { AuthNavbarLink } from '../auth/AuthNavbarLink';

interface StoreHeaderProps {
  showSubNav?: boolean;
  showLocation?: boolean;
  initialQuery?: string;
  onSearchSubmit?: (q: string) => void;
}

export default function StoreHeader({
  showSubNav = false,
  showLocation = false,
  initialQuery = '',
  onSearchSubmit,
}: StoreHeaderProps) {
  const { count: cartCount } = useCart();
  const { requireAuth } = useAuth();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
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
    <header className="site-header">
      <div className="topbar wrap">
        {showSubNav && (
          <button
            type="button"
            className="mobile-menu"
            onClick={() => setMenu((m) => !m)}
            aria-label="Open menu"
          >
            {menu ? <X /> : <Menu />}
          </button>
        )}

        <Link href="/" className="brand" aria-label="Bihar Basket Home">
          <span className="brand-mark">BB</span>
          <div>
            <strong>BIHAR</strong>
            <small>BASKET</small>
          </div>
        </Link>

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
            placeholder="Search authentic Bihari foods..."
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
          <AuthNavbarLink />
          <Link className="bag" href="/cart" aria-label="Shopping cart">
            <ShoppingBag size={21} />
            <i>{cartCount}</i>
            <span>Cart</span>
          </Link>
        </div>
      </div>

      {showSubNav && (
        <nav className={`nav ${menu ? 'show' : ''}`}>
          <div className="wrap nav-inner">
            <div className="nav-links">
              <Link href="/categories">Shop by Category</Link>
              <Link href="/shop">All Products</Link>
              <Link href="/shop?sort=popular">Best Sellers</Link>
              <Link href="/shop">Festival Specials</Link>
              <Link href="/#story">About Us</Link>
            </div>
            <span className="promo">Authentic Bihari Flavours — Delivered Across USA</span>
          </div>
        </nav>
      )}
    </header>
  );
}
