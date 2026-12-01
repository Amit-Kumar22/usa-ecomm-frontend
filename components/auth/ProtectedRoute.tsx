'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';

export default function ProtectedRoute({ children, requireAdmin = false }: { children: React.ReactNode; requireAdmin?: boolean }) {
  const { loading, isAuthenticated, isAdmin } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) router.replace('/login');
    else if (requireAdmin && !isAdmin) router.replace('/');
  }, [loading, isAuthenticated, isAdmin, requireAdmin, router]);

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!isAuthenticated) return null;
  if (requireAdmin && !isAdmin) return null;
  return <>{children}</>;
}