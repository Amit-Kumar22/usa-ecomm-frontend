'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import { isWarehouseRole } from '../../lib/authHelpers';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';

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
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace(loginUrlWithRedirect(`${window.location.pathname}${window.location.search}`));
      return;
    }
    if (requireAdmin && !isAdmin) {
      router.replace('/');
      return;
    }
    if (requireWarehouse && !canWarehouse) {
      router.replace('/');
      return;
    }
    if (requireStaff && !isStaff) {
      router.replace('/');
      return;
    }
  }, [loading, isAuthenticated, isAdmin, isStaff, canWarehouse, requireAdmin, requireStaff, requireWarehouse, needsStaff, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return null;
  if (requireAdmin && !isAdmin) return null;
  if (requireWarehouse && !canWarehouse) return null;
  if (requireStaff && !isStaff) return null;
  return <>{children}</>;
}
