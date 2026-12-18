'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isAdminRole, isWarehouseRole } from '../../lib/authHelpers';

/*
 * One back control for every admin page.
 *
 * By default AdminHeader shows it in the top-left corner. A page can instead place
 * it inline (e.g. first item of its toolbar) with <AdminBackButton inline />; the
 * header copy then hides so a page never shows two. A page with its own leave
 * logic (unsaved changes) registers it with useAdminBackOverride().
 */

// ---------- In-app admin history ----------
// AdminLayout remounts on every admin page, so the trail lives at module level.
// It survives client-side navigation and resets on a full reload, which is
// exactly when "back" should fall back to the parent page instead.
const trail: string[] = [];
let replacingTop = false;

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Call once in AdminLayout: records admin page visits in this tab. */
export function useAdminNavTrail() {
  const pathname = usePathname();
  // Layout effect: runs before the back button's effects read the trail.
  useIsomorphicLayoutEffect(() => {
    if (!pathname) return;
    if (trail[trail.length - 1] === pathname) return;
    if (replacingTop && trail.length > 0) {
      trail[trail.length - 1] = pathname;
    } else if (trail[trail.length - 2] === pathname) {
      trail.pop(); // browser Back (or our router.back())
    } else {
      trail.push(pathname);
    }
    replacingTop = false;
  }, [pathname]);
}

function hasAdminHistory() {
  return trail.length >= 2;
}

// ---------- Parent fallback ----------
/** Pages whose natural parent is not simply the URL one level up. */
const PARENT_OVERRIDES: Array<[RegExp, string]> = [
  [/^\/admin\/(categories|collections|banners)$/, '/admin/products'],
  [/^\/admin\/payments$/, '/admin/orders'],
  [/^\/admin\/issues$/, '/admin/orders'],
  [/^\/admin\/shipping\/rates$/, '/admin/shipping/zones'],
];

function landingPath(role: unknown): string {
  if (isAdminRole(role)) return '/admin/dashboard';
  if (isWarehouseRole(role)) return '/admin/warehouse';
  return '/admin/orders';
}

/** Where "back" goes when there is no earlier admin page in this tab; null on the landing page. */
export function adminParentPath(pathname: string, role: unknown): string | null {
  const path = pathname.replace(/\/+$/, '') || '/admin';
  const landing = landingPath(role);
  if (path === landing) return null;
  for (const [pattern, parent] of PARENT_OVERRIDES) {
    if (pattern.test(path)) return parent;
  }
  const segments = path.split('/').filter(Boolean); // ['admin', 'inventory', 'batches']
  if (segments.length <= 2) return landing;
  return `/${segments.slice(0, -1).join('/')}`;
}

// ---------- Slot coordination ----------
interface AdminBackContextValue {
  inlineCount: number;
  claimInline: () => () => void;
  overrideRef: React.MutableRefObject<(() => void) | null>;
}

const AdminBackContext = createContext<AdminBackContextValue | null>(null);

export function AdminBackProvider({ children }: { children: React.ReactNode }) {
  const [inlineCount, setInlineCount] = useState(0);
  const overrideRef = useRef<(() => void) | null>(null);
  const claimInline = useCallback(() => {
    setInlineCount((count) => count + 1);
    return () => setInlineCount((count) => Math.max(0, count - 1));
  }, []);
  const value = useMemo(() => ({ inlineCount, claimInline, overrideRef }), [inlineCount, claimInline]);
  return <AdminBackContext.Provider value={value}>{children}</AdminBackContext.Provider>;
}

/** Run `handler` instead of the default back navigation while the calling page is mounted. */
export function useAdminBackOverride(handler: () => void) {
  const ctx = useContext(AdminBackContext);
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!ctx) return;
    const ref = ctx.overrideRef;
    const run = () => latest.current();
    ref.current = run;
    return () => {
      if (ref.current === run) ref.current = null;
    };
  }, [ctx]);
}

/** True when a page has placed its own inline back button (the header hides its copy). */
export function useAdminBackInlineActive() {
  return (useContext(AdminBackContext)?.inlineCount ?? 0) > 0;
}

// ---------- Button ----------
export default function AdminBackButton({
  inline = false,
  className = '',
}: {
  /** Placed by the page itself (e.g. in its toolbar) instead of the header. */
  inline?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname() || '/admin';
  const { user } = useAuth();
  const ctx = useContext(AdminBackContext);
  const [canGoBack, setCanGoBack] = useState(false);

  useEffect(() => {
    if (!inline || !ctx) return;
    return ctx.claimInline();
    // claimInline is stable; claim once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline]);

  useEffect(() => {
    setCanGoBack(hasAdminHistory());
  }, [pathname]);

  const parent = adminParentPath(pathname, user?.role);

  const goBack = useCallback(() => {
    const override = ctx?.overrideRef.current;
    if (override) {
      override();
      return;
    }
    if (hasAdminHistory()) {
      router.back();
      return;
    }
    const target = adminParentPath(pathname, user?.role);
    if (target) {
      // Replace, so browser Back from the parent does not return to this page.
      replacingTop = true;
      router.replace(target);
    }
  }, [ctx, pathname, router, user?.role]);

  // Landing page opened directly: nowhere to go back to.
  if (!canGoBack && !parent) return null;

  return (
    <button
      type="button"
      className={`admin-back-icon${inline ? ' is-inline' : ''} ${className}`.trim()}
      onClick={goBack}
      aria-label="Go back"
      data-tooltip="Go Back"
    >
      <ArrowLeft size={16} aria-hidden="true" />
    </button>
  );
}
