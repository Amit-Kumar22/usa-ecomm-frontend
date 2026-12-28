'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight, LogOut, Menu, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseOnly } from '../../lib/adminAccess';
import { getAdminBreadcrumb } from './adminNav';
import AdminBackButton, { useAdminBackInlineActive } from './AdminBackButton';

export default function AdminHeader({ onMenuClick }: { onMenuClick?: () => void }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const pageHasOwnBack = useAdminBackInlineActive();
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
  const crumbs = getAdminBreadcrumb(pathname);
  const pageTitle = crumbs[crumbs.length - 1] || 'Admin Panel';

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
      {!pageHasOwnBack && <AdminBackButton className="admin-header-back" />}
      <div className="admin-header-title">
        <nav className="admin-breadcrumb" aria-label="Breadcrumb">
          <span className="admin-breadcrumb-root">{isWarehouseOnly(user?.role) ? 'Warehouse' : 'Admin'}</span>
          {crumbs.map((crumb, index) => (
            <React.Fragment key={`${crumb}-${index}`}>
              <ChevronRight size={13} className="admin-breadcrumb-sep" aria-hidden="true" />
              <span
                className={index === crumbs.length - 1 ? 'admin-breadcrumb-current' : 'admin-breadcrumb-item'}
                aria-current={index === crumbs.length - 1 ? 'page' : undefined}
              >
                {crumb}
              </span>
            </React.Fragment>
          ))}
        </nav>
        <span className="admin-header-page" aria-hidden="true">{pageTitle}</span>
      </div>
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
                  <small>{email || 'Staff account'}</small>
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
