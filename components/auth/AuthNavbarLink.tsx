'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Bell, ChevronDown, Gift, Heart, LogOut, MapPin, Package, PackageOpen, User, BellRing } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

type MenuPhase = 'closed' | 'open' | 'closing';

const MENU_WIDTH = 280;
const MENU_GAP = 8;
const VIEWPORT_MARGIN = 12;
const MIN_MENU_HEIGHT = 180;
const CLOSE_ANIMATION_MS = 140;

function menuItems(menu: HTMLElement | null): HTMLElement[] {
  return menu ? Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')) : [];
}

/**
 * Navbar authentication control:
 * - "Sign In" button when logged out (opens auth modal)
 * - Account trigger + dropdown menu (account, profile, orders, addresses, wishlist, logout) when logged in
 */
export function AuthNavbarLink() {
  const { user, profile, isAuthenticated, openAuthModal, logout } = useAuth();
  const [phase, setPhase] = useState<MenuPhase>('closed');
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusFirstOnOpen = useRef(false);
  const pathname = usePathname();
  const showDropdown = phase === 'open';

  const openMenu = useCallback((viaKeyboard = false) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    focusFirstOnOpen.current = viaKeyboard;
    setPhase('open');
  }, []);

  /** Animate out, then unmount. */
  const closeMenu = useCallback((returnFocus = false) => {
    setPhase((current) => (current === 'open' ? 'closing' : current));
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPhase('closed'), CLOSE_ANIMATION_MS);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  // Kept for the existing call sites: false closes the menu.
  const setShowDropdown = useCallback((value: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof value === 'function' ? value(phase === 'open') : value;
    if (next) openMenu();
    else closeMenu();
  }, [phase, openMenu, closeMenu]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  // Close on navigation (e.g. browser Back while the menu is open).
  const lastPathname = useRef(pathname);
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    closeMenu();
  }, [pathname, closeMenu]);

  // Fit the menu to the space below the trigger and keep it inside the viewport.
  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    const wrapper = dropdownRef.current;
    if (!trigger || !wrapper) return;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const triggerRect = trigger.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const width = Math.min(MENU_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2);
    // Right-aligned with the trigger, clamped to the screen edges.
    const left = Math.min(
      Math.max(triggerRect.right - width, VIEWPORT_MARGIN),
      viewportWidth - VIEWPORT_MARGIN - width,
    );
    const top = triggerRect.bottom + MENU_GAP;
    const maxHeight = Math.max(MIN_MENU_HEIGHT, viewportHeight - top - VIEWPORT_MARGIN);
    setMenuStyle({
      top: top - wrapperRect.top,
      left: left - wrapperRect.left,
      right: 'auto',
      width,
      maxHeight,
    });
  }, []);

  useLayoutEffect(() => {
    if (phase !== 'open') return;
    positionMenu();
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, { passive: true });
    window.visualViewport?.addEventListener('resize', positionMenu);
    return () => {
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu);
      window.visualViewport?.removeEventListener('resize', positionMenu);
    };
  }, [phase, positionMenu]);

  useEffect(() => {
    if (phase !== 'open') return;
    if (focusFirstOnOpen.current) {
      focusFirstOnOpen.current = false;
      menuItems(menuRef.current)[0]?.focus();
    }
    // pointerdown covers mouse, touch and pen.
    const handlePointerDown = (event: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) closeMenu();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [phase, closeMenu]);

  const onTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openMenu(true);
      if (phase === 'open') menuItems(menuRef.current)[0]?.focus();
    }
  };

  /** Arrow keys move between options; Tab leaves and closes the menu. */
  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = menuItems(menuRef.current);
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length;
    else if (event.key === 'ArrowUp') next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else if (event.key === 'Tab') closeMenu();
    if (next !== null) {
      event.preventDefault();
      items[next].focus();
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="navbar-auth-actions">
        <button
          type="button"
          className="account-link action-icon"
          onClick={(e) => {
            e.stopPropagation();
            setShowDropdown(false);
            openAuthModal();
          }}
          aria-label="Account"
        >
          <User size={20} />
          <span>Account</span>
        </button>
      </div>
    );
  }

  const displayName = profile?.fullName || user?.fullName || user?.name || user?.email?.split('@')[0] || 'Account';
  const displayEmail = profile?.email || user?.email || '';
  const handleLogout = () => {
    setShowDropdown(false);
    logout();
  };

  return (
    <div className="navbar-profile-dropdown" ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        className="navbar-profile-trigger"
        onClick={() => (showDropdown ? closeMenu() : openMenu())}
        onKeyDown={onTriggerKeyDown}
        aria-expanded={showDropdown}
        aria-haspopup="menu"
        aria-controls={phase !== 'closed' ? 'navbar-profile-menu' : undefined}
        aria-label="Customer account menu"
      >
        <User size={19} aria-hidden="true" />
        <span className="profile-name">{displayName}</span>
        <ChevronDown size={14} className={`profile-arrow ${showDropdown ? 'open' : ''}`} />
      </button>

      {phase !== 'closed' && (
        <div
          ref={menuRef}
          id="navbar-profile-menu"
          className="profile-dropdown-menu"
          role="menu"
          aria-label="Account options"
          data-state={phase}
          style={menuStyle}
          onKeyDown={onMenuKeyDown}
        >
          <div className="profile-dropdown-header">
            <b>{displayName}</b>
            {displayEmail && <small>{displayEmail}</small>}
          </div>

          <Link
            href="/account"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <User size={15} />
            <span>My Account</span>
          </Link>
          <Link
            href="/account/profile"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <User size={15} />
            <span>My Profile</span>
          </Link>
          <Link
            href="/account/orders"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <Package size={15} />
            <span>My Orders</span>
          </Link>
          <Link
            href="/account/notifications"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <Bell size={15} />
            <span>Notifications</span>
          </Link>
          <Link
            href="/account/addresses"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <MapPin size={15} />
            <span>Saved Addresses</span>
          </Link>
          <Link
            href="/account/wishlist"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <Heart size={15} />
            <span>Wishlist</span>
          </Link>
          <Link
            href="/account/gift-cards"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <Gift size={15} />
            <span>Gift Cards</span>
          </Link>
          <Link
            href="/account/subscriptions"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <PackageOpen size={15} />
            <span>My Subscriptions</span>
          </Link>
          <Link
            href="/account/stock-alerts"
            className="profile-dropdown-item"
            role="menuitem"
            onClick={() => setShowDropdown(false)}
          >
            <BellRing size={15} />
            <span>My Stock Alerts</span>
          </Link>

          <div className="profile-dropdown-divider" role="separator" />

          <button
            type="button"
            className="profile-dropdown-item danger"
            role="menuitem"
            onClick={handleLogout}
          >
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}
