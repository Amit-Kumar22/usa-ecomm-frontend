'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { User, LogOut, ChevronDown, MapPin } from 'lucide-react';

/**
 * Navbar authentication link that shows:
 * - "Sign In" when not logged in (opens auth modal)
 * - User name + profile icon with dropdown when logged in
 */
export function AuthNavbarLink() {
  const { user, isAuthenticated, openAuthModal, closeAuthModal } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignInClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Open the auth modal
    openAuthModal();
    setShowDropdown(false);
  };

  const handleProfileClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDropdown(!showDropdown);
  };

  const handleDropdownItemClick = (item: string) => {
    setShowDropdown(false);
    
    if (item === 'logout') {
      closeAuthModal();
    }
  };

  if (!isAuthenticated) {
    return (
      <button
        className="account-link"
        onClick={handleSignInClick}
        aria-label="Sign in"
      >
        <User size={16} /> Sign In
      </button>
    );
  }

  // User is authenticated - show profile name and dropdown
  const name = user?.fullName || user?.name || 'Account';

  return (
    <div className="navbar-profile-dropdown" style={{ position: 'relative', display: 'inline-block' }}>
      <div
        onClick={(e) => {
          e.stopPropagation();
          setShowDropdown(!showDropdown);
        }}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
        ref={dropdownRef}
      >
        <User size={20} className="profile-icon" />
        <span className="profile-name">{name}</span>
        <ChevronDown size={12} className="profile-arrow" />
      </div>

      {showDropdown && (
        <div className="profile-dropdown-menu" style={{ 
          position: 'absolute', 
          top: '100%', 
          right: 0, 
          marginTop: '8px', 
          background: 'white', 
          borderRadius: '8px', 
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)', 
          minWidth: '180px', 
          padding: '12px 0', 
          zIndex: 100,
          opacity: 0,
          visibility: 'hidden',
          transition: 'opacity 0.2s ease',
        }}>
          <div style={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
            right: 0, 
            opacity: 1, 
            visibility: 'visible',
            transition: 'opacity 0.2s ease',
          }}>
            <a href="/account" style={{ 
              display: 'block', 
              padding: '8px 16px', 
              fontSize: '14px', 
              color: '#333', 
              textDecoration: 'none',
              borderRadius: '4px',
            }} onClick={(e: React.MouseEvent) => { e.preventDefault(); handleDropdownItemClick('profile'); }}>
              <User size={14} /> My Profile
            </a>
            <a href="/account/orders" style={{ 
              display: 'block', 
              padding: '8px 16px', 
              fontSize: '14px', 
              color: '#333', 
              textDecoration: 'none',
              borderRadius: '4px',
            }} onClick={(e: React.MouseEvent) => { e.preventDefault(); handleDropdownItemClick('orders'); }}>
              My Orders
            </a>
            <a href="/account/addresses" style={{ 
              display: 'block', 
              padding: '8px 16px', 
              fontSize: '14px', 
              color: '#333', 
              textDecoration: 'none',
              borderRadius: '4px',
            }} onClick={(e: React.MouseEvent) => { e.preventDefault(); handleDropdownItemClick('addresses'); }}>
              <MapPin size={14} /> My Addresses
            </a>
            <hr style={{ border: '1px solid #eee', margin: '8px 0' }} />
            <a href="#" style={{
              display: 'block',
              padding: '8px 16px',
              fontSize: '14px',
              color: '#333',
              textDecoration: 'none',
              borderRadius: '4px',
            }} onClick={(e: React.MouseEvent) => { e.preventDefault(); handleDropdownItemClick('logout'); }}>
              <LogOut size={14} /> Logout
            </a>
          </div>
        </div>
      )}
    </div>
  );
}