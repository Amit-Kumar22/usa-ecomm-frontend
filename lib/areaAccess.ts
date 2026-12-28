import { isAdminRole, isStaffRole, isWarehouseRole } from './authHelpers';
import { canOpenAdminPath } from './adminAccess';
import { SESSION_KEYS } from './tokenStorage';

/**
 * Storefront-side pages a signed-in admin may still open: links from account
 * emails, and the live policy pages that the admin page editor links to.
 */
const STAFF_ALLOWED_PATHS = [
  '/pages',
  '/forgot-password',
  '/reset-password',
  '/accept-invite',
  '/verify-email',
  '/notifications/unsubscribe',
];

export function isAdminPath(pathname?: string | null): boolean {
  return pathname === '/admin' || Boolean(pathname?.startsWith('/admin/'));
}

export function isStaffAllowedPath(pathname?: string | null): boolean {
  return isAdminPath(pathname)
    || STAFF_ALLOWED_PATHS.some((path) => pathname === path || pathname?.startsWith(`${path}/`));
}

/** Where a staff role starts in the admin panel; null for customers. */
export function staffLandingPath(role: unknown): string | null {
  if (isAdminRole(role)) return '/admin/dashboard';
  if (isWarehouseRole(role)) return '/admin/warehouse';
  if (isStaffRole(role)) return '/admin/orders';
  return null;
}

/** Where to go after signing in. `redirectTo` only applies within the role's own area. */
export function postLoginPath(role: unknown, redirectTo?: string | null): string {
  const landing = staffLandingPath(role);
  const redirectIsAdmin = isAdminPath(redirectTo?.split(/[?#]/)[0]);
  if (landing) return redirectTo && redirectIsAdmin && canOpenAdminPath(role, redirectTo) ? redirectTo : landing;
  return redirectTo && !redirectIsAdmin ? redirectTo : '/';
}

/**
 * Runs before the page paints, so a signed-in admin opening a storefront URL
 * never sees it flash up. StorefrontGate enforces the same rule in React.
 */
export const STOREFRONT_REDIRECT_SCRIPT = `(function(){try{
var s=localStorage;
if(!s.getItem(${JSON.stringify(SESSION_KEYS.admin.access)})&&!s.getItem(${JSON.stringify(SESSION_KEYS.admin.refresh)}))return;
var p=location.pathname;
if(${JSON.stringify(['/admin', ...STAFF_ALLOWED_PATHS])}.some(function(a){return p===a||p.indexOf(a+'/')===0}))return;
document.documentElement.style.visibility='hidden';
location.replace('/admin/dashboard');
}catch(e){}})();`;
