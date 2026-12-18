'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import ProtectedRoute from '../auth/ProtectedRoute';
import { AdminBackProvider, useAdminNavTrail } from './AdminBackButton';
import AdminOverlayManager from './AdminOverlayManager';

export default function AdminLayout({
  children,
  allowStaff = false,
  requireWarehouse = false,
}: {
  children: React.ReactNode;
  allowStaff?: boolean;
  requireWarehouse?: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useAdminNavTrail();

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    const desktop = window.matchMedia('(min-width: 1025px)');
    const onDesktop = () => {
      if (desktop.matches) setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onDesktop);
    return () => {
      window.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onDesktop);
    };
  }, []);

  return (
    <ProtectedRoute
      requireAdmin={!allowStaff && !requireWarehouse}
      requireStaff={allowStaff && !requireWarehouse}
      requireWarehouse={requireWarehouse}
    >
      <AdminBackProvider>
      <AdminOverlayManager />
      <div className="admin-shell">
        <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        {sidebarOpen && (
          <button
            type="button"
            className="admin-sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div className="admin-main">
          <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
          <main className="admin-content" id="admin-main-content">{children}</main>
          <footer className="admin-footer">
            <span>© {new Date().getFullYear()} Bihari Bazaar · Admin panel</span>
            <Link href="/" className="admin-footer-link">Visit store</Link>
          </footer>
        </div>
      </div>
      </AdminBackProvider>
    </ProtectedRoute>
  );
}