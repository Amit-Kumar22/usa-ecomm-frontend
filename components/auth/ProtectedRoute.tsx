'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import { isWarehouseRole } from '../../lib/authHelpers';

export default function ProtectedRoute({
  children,
  requireAdmin = false,
  requireStaff = false,
  requireWarehouse = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireStaff?: boolean;
  requireWarehouse?: boolean;
}) {
  const { loading, isAuthenticated, isAdmin, isStaff, user } = useAuth();
  const router = useRouter();
  const needsStaff = requireAdmin || requireStaff || requireWarehouse;
  // Warehouse operations are limited to WAREHOUSE_STAFF, ADMIN and SUPER_ADMIN.
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) router.replace(needsStaff ? '/admin/login' : '/login');
    else if (requireAdmin && !isAdmin) router.replace('/');
    else if (requireWarehouse && !canWarehouse) router.replace('/');
    else if (requireStaff && !isStaff) router.replace('/');
  }, [loading, isAuthenticated, isAdmin, isStaff, canWarehouse, requireAdmin, requireStaff, requireWarehouse, needsStaff, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return null;
  if (requireAdmin && !isAdmin) return null;
  if (requireWarehouse && !canWarehouse) return null;
  if (requireStaff && !isStaff) return null;
  return <>{children}</>;
}
