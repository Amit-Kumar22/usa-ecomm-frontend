import { isAdminRole, isSupportRole, isWarehouseRole } from './authHelpers';

/**
 * Which admin pages each staff role may open. The sidebar, the page guard and the
 * sign-in redirect all read this, and the API checks every request again.
 * ADMIN and SUPER_ADMIN open everything; a page not listed here is theirs alone.
 */
const SUPPORT_PAGES = [
  '/admin/orders',
  '/admin/returns',
  '/admin/issues',
  '/admin/reviews',
  '/admin/questions',
  '/admin/preorders',
  '/admin/users',
  '/admin/segments',
  '/admin/rewards',
  '/admin/gift-cards',
  '/admin/subscriptions',
  '/admin/notifications',
  // Only the Address Verification tab.
  '/admin/settings',
];

const WAREHOUSE_PAGES = ['/admin/warehouse'];

const covers = (pages: string[], path: string) => pages.some((page) => path === page || path.startsWith(`${page}/`));

export function canOpenAdminPath(role: unknown, pathname?: string | null): boolean {
  if (isAdminRole(role)) return true;
  const path = (pathname ?? '').split(/[?#]/)[0].replace(/\/+$/, '');
  return (isSupportRole(role) && covers(SUPPORT_PAGES, path))
    || (isWarehouseRole(role) && covers(WAREHOUSE_PAGES, path));
}

/** Staff who only have the Warehouse app; to them it is not "the admin panel". */
export function isWarehouseOnly(role: unknown): boolean {
  return isWarehouseRole(role) && !isAdminRole(role);
}
