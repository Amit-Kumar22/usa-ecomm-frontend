'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, ChevronDown, Heart, LogOut, MapPin, Package, Shield, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * Navbar authentication control:
 * - "Sign In" button when logged out (opens auth modal)
 * - Account trigger + dropdown menu (account, profile, orders, addresses, wishlist, logout) when logged in
 */
export function AuthNavbarLink() {
  const { user, profile, isAuthenticated, isAdmin, openAuthModal, logout } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showDropdown) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDropdown]);

  if (!isAuthenticated) {
    return (
      <div className="navbar-auth-actions">
        <button
          type="button"
          className="account-link"
          onClick={(e) => {
            e.stopPropagation();
            setShowDropdown(false);
            openAuthModal();
          }}
          aria-label="Sign in"
        >
          <User size={18} />
          <span>Sign In</span>
        </button>
        <Link href="/register" className="create-account-link">Create account</Link>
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
        type="button"
        className="navbar-profile-trigger"
        onClick={() => setShowDropdown((prev) => !prev)}
        aria-expanded={showDropdown}
        aria-haspopup="menu"
        aria-label="Customer account menu"
      >
        <User size={19} aria-hidden="true" />
        <span className="profile-name">{displayName}</span>
        <ChevronDown size={14} className={`profile-arrow ${showDropdown ? 'open' : ''}`} />
      </button>

      {showDropdown && (
        <div className="profile-dropdown-menu" role="menu">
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
          {isAdmin && (
            <Link
              href="/admin/dashboard"
              className="profile-dropdown-item"
              role="menuitem"
              onClick={() => setShowDropdown(false)}
            >
              <Shield size={15} />
              <span>Admin Dashboard</span>
            </Link>
          )}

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
