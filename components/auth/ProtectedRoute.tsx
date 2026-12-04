'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';

export default function ProtectedRoute({
  children,
  requireAdmin = false,
  requireStaff = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireStaff?: boolean;
}) {
  const { loading, isAuthenticated, isAdmin, isStaff } = useAuth();
  const router = useRouter();
  const needsStaff = requireAdmin || requireStaff;

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) router.replace(needsStaff ? '/admin/login' : '/login');
    else if (requireAdmin && !isAdmin) router.replace('/');
    else if (requireStaff && !isStaff) router.replace('/');
  }, [loading, isAuthenticated, isAdmin, isStaff, requireAdmin, requireStaff, needsStaff, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return null;
  if (requireAdmin && !isAdmin) return null;
  if (requireStaff && !isStaff) return null;
  return <>{children}</>;
}
