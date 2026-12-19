'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { isStaffAllowedPath, postLoginPath } from '../../lib/areaAccess';
import { safeRedirectPath } from '../../lib/safeRedirect';

/** Keeps admin accounts out of the customer website; guests and customers pass through. */
export default function StorefrontGate({ children }: { children: React.ReactNode }) {
  const { user, isStaff } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const blocked = isStaff && !isStaffAllowedPath(pathname);

  React.useEffect(() => {
    if (!blocked) return;
    // Right after an admin signs in, honour the admin page they were sent to /login from.
    const returnTo = pathname === '/login'
      ? safeRedirectPath(new URLSearchParams(window.location.search).get('redirect'))
      : null;
    router.replace(postLoginPath(user?.role, returnTo));
  }, [blocked, pathname, router, user?.role]);

  if (blocked) return <div className="page-loading">Loading...</div>;
  return <>{children}</>;
}
