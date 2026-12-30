'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import ProtectedRoute from '../auth/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseOnly } from '../../lib/adminAccess';
import { AdminBackProvider, useAdminNavTrail } from './AdminBackButton';
import AdminOverlayManager from './AdminOverlayManager';

/** Who may open each page is set in lib/adminAccess.ts. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const { user } = useAuth();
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

  // Table cells are single-line and long text ends in "…": show the full text on hover.
  useEffect(() => {
    const onOver = (event: MouseEvent) => {
      const cell = (event.target as Element | null)?.closest?.('.admin-content td');
      if (!(cell instanceof HTMLElement)) return;
      const ownTitle = cell.hasAttribute('title') && !cell.dataset.autoTitle;
      if (ownTitle) return;
      const truncated = cell.scrollWidth > cell.clientWidth + 1
        || Array.from(cell.children).some((child) => child instanceof HTMLElement && child.scrollWidth > child.clientWidth + 1);
      const text = cell.innerText.trim().replace(/\s*\n\s*/g, ' · ');
      if (truncated && text) {
        cell.title = text;
        cell.dataset.autoTitle = 'true';
      } else if (cell.dataset.autoTitle) {
        cell.removeAttribute('title');
        delete cell.dataset.autoTitle;
      }
    };
    document.addEventListener('mouseover', onOver);
    return () => document.removeEventListener('mouseover', onOver);
  }, []);

  return (
    <ProtectedRoute adminPath={pathname}>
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
            <span>© {new Date().getFullYear()} SanskarVirasat · {isWarehouseOnly(user?.role) ? 'Warehouse app' : 'Admin panel'}</span>
          </footer>
        </div>
      </div>
      </AdminBackProvider>
    </ProtectedRoute>
  );
}