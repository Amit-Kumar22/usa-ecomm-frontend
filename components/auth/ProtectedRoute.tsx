'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import { isWarehouseRole } from '../../lib/authHelpers';
import { staffLandingPath } from '../../lib/areaAccess';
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
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace(loginUrlWithRedirect(`${window.location.pathname}${window.location.search}`));
      return;
    }
    const ownArea = staffLandingPath(user?.role) ?? '/';
    if (requireAdmin && !isAdmin) {
      router.replace(ownArea);
      return;
    }
    if (requireWarehouse && !canWarehouse) {
      router.replace(ownArea);
      return;
    }
    if (requireStaff && !isStaff) {
      router.replace(ownArea);
      return;
    }
  }, [loading, isAuthenticated, isAdmin, isStaff, canWarehouse, requireAdmin, requireStaff, requireWarehouse, user?.role, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return null;
  if (requireAdmin && !isAdmin) return null;
  if (requireWarehouse && !canWarehouse) return null;
  if (requireStaff && !isStaff) return null;
  return <>{children}</>;
}
