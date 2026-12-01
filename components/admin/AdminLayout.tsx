'use client';

import React from 'react';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import ProtectedRoute from '../auth/ProtectedRoute';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requireAdmin>
      <div className="admin-shell">
        <AdminSidebar />
        <div className="admin-main">
          <AdminHeader />
          <div className="admin-content">{children}</div>
        </div>
      </div>
    </ProtectedRoute>
  );
}