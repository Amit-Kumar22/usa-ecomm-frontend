'use client';

import React, { useEffect, useState } from 'react';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import ProtectedRoute from '../auth/ProtectedRoute';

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
          <div className="admin-content">{children}</div>
        </div>
      </div>
    </ProtectedRoute>
  );
}