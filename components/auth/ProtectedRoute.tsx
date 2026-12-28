'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import { canOpenAdminPath } from '../../lib/adminAccess';
import { staffLandingPath } from '../../lib/areaAccess';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';

export default function ProtectedRoute({
  children,
  adminPath,
}: {
  children: React.ReactNode;
  /** An admin page: only staff whose role may open this path see it; others go to their own area. */
  adminPath?: string;
}) {
  const { loading, isAuthenticated, user } = useAuth();
  const router = useRouter();
  const allowed = adminPath === undefined || canOpenAdminPath(user?.role, adminPath);

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace(loginUrlWithRedirect(`${window.location.pathname}${window.location.search}`));
      return;
    }
    if (!allowed) router.replace(staffLandingPath(user?.role) ?? '/');
  }, [loading, isAuthenticated, allowed, user?.role, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated || !allowed) return null;
  return <>{children}</>;
}
