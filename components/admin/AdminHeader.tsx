'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AdminHeader({ onMenuClick }: { onMenuClick?: () => void }) {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const displayName = user?.fullName || user?.name || 'Admin';
  const email = user?.email || '';
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join('') || 'A';
  return (
    <header className="admin-header">
      <button
        type="button"
        className="admin-menu-toggle"
        onClick={onMenuClick}
        aria-label="Open admin navigation"
      >
        <Menu size={19} />
      </button>
      <div className="admin-header-title">Admin Panel</div>
      <div className="admin-header-actions">
        <div className="admin-profile" ref={profileRef}>
          <button
            type="button"
            className="admin-profile-trigger"
            aria-label="Open profile menu"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
          >
            <span className="admin-profile-avatar" aria-hidden="true">{initials}</span>
            <span className="admin-profile-copy">
              <strong>{displayName}</strong>
              <small>{email}</small>
            </span>
            <ChevronDown size={15} className={`admin-profile-chevron${profileOpen ? ' is-open' : ''}`} />
          </button>
          {profileOpen && (
            <div className="admin-profile-menu" role="menu">
              <div className="admin-profile-menu-head">
                <UserCircle size={18} />
                <div>
                  <strong>{displayName}</strong>
                  <small>{email || 'Administrator account'}</small>
                </div>
              </div>
              <button
                type="button"
                className="admin-profile-menu-item danger"
                role="menuitem"
                onClick={() => { setProfileOpen(false); logout(); }}
              >
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
