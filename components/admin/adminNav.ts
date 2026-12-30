import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  CalendarClock,
  Bell,
  BookOpen,
  Boxes,
  ClipboardList,
  CreditCard,
  FileText,
  FolderTree,
  History,
  Image as ImageIcon,
  Images,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Map,
  Package,
  PackageCheck,
  PackageSearch,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Tags,
  TicketPercent,
  PackagePlus,
  Zap,
  MessageCircleQuestion,
  Truck,
  UserRound,
  Users,
  Warehouse,
  Undo2,
  Award,
  Gift,
  UsersRound,
  PackageOpen,
} from 'lucide-react';
import { canOpenAdminPath, isWarehouseOnly } from '../../lib/adminAccess';
import { isAdminRole } from '../../lib/authHelpers';

export type AdminNavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };
export type AdminNavSection = {
  label: string;
  icon?: LucideIcon;
  items: AdminNavItem[];
  /** Collapsible sections render as a dropdown with an open/closed state. */
  collapsible?: boolean;
};

/* Top-level links shown above the grouped sections for full admins. */
export const overviewItems: AdminNavItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

export const adminSections: AdminNavSection[] = [
  {
    label: 'Sales',
    icon: ShoppingCart,
    collapsible: true,
    items: [
      { href: '/admin/orders', label: 'Orders', icon: ShoppingCart },
      { href: '/admin/payments', label: 'Payments', icon: CreditCard },
      { href: '/admin/returns', label: 'Returns', icon: Undo2 },
      { href: '/admin/issues', label: 'Problem reports', icon: LifeBuoy, exact: true },
      { href: '/admin/reviews', label: 'Reviews', icon: Star },
      { href: '/admin/questions', label: 'Product questions', icon: MessageCircleQuestion },
    ],
  },
  {
    label: 'Catalog & stock',
    icon: Package,
    collapsible: true,
    items: [
      { href: '/admin/products', label: 'Products', icon: Package },
      { href: '/admin/collections', label: 'Collections', icon: Layers },
      { href: '/admin/categories', label: 'Categories', icon: FolderTree },
      { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
      { href: '/admin/preorders', label: 'Pre-orders', icon: CalendarClock },
      { href: '/admin/procurement', label: 'Suppliers & POs', icon: Truck, exact: true },
    ],
  },
  {
    label: 'Shipping & pricing',
    icon: Truck,
    collapsible: true,
    items: [
      { href: '/admin/shipping/zones', label: 'Shipping zones', icon: Map },
      { href: '/admin/shipping/rates', label: 'Shipping rates', icon: Tags },
      { href: '/admin/duties', label: 'Duties & tax', icon: Receipt },
      { href: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
      { href: '/admin/combos', label: 'Buy-together deals', icon: PackagePlus },
      { href: '/admin/sales', label: 'Flash sales', icon: Zap },
    ],
  },
  {
    label: 'People',
    icon: Users,
    collapsible: true,
    items: [
      { href: '/admin/customers', label: 'Customers', icon: UserRound },
      { href: '/admin/segments', label: 'Customer segments', icon: UsersRound },
      { href: '/admin/rewards', label: 'Rewards & loyalty', icon: Award },
      { href: '/admin/gift-cards', label: 'Gift cards', icon: Gift },
      { href: '/admin/subscriptions', label: 'Subscription boxes', icon: PackageOpen },
      { href: '/admin/users', label: 'Users & audit', icon: ShieldCheck },
    ],
  },
  {
    label: 'Storefront content',
    icon: Store,
    collapsible: true,
    items: [
      { href: '/admin/banners', label: 'Banners', icon: ImageIcon },
      { href: '/admin/media', label: 'Media library', icon: Images },
      { href: '/admin/pages', label: 'Content pages', icon: FileText },
      { href: '/admin/blog', label: 'Blog management', icon: BookOpen },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/warehouse', label: 'Warehouse app', icon: Warehouse },
      { href: '/admin/notifications', label: 'Notifications', icon: Bell },
      { href: '/admin/audit-logs', label: 'Audit Logs', icon: History },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const warehouseItems: AdminNavItem[] = [
  { href: '/admin/warehouse', label: 'Warehouse app', icon: Warehouse, exact: true },
  { href: '/admin/warehouse/orders', label: 'Fulfillment queue', icon: ClipboardList },
  { href: '/admin/warehouse/shipments', label: 'Shipments', icon: Truck },
  { href: '/admin/warehouse/purchase-orders', label: 'Purchase orders', icon: FileText },
  { href: '/admin/warehouse/goods-receipts', label: 'Goods receipts', icon: PackageCheck },
  { href: '/admin/warehouse/stock', label: 'Stock lookup', icon: PackageSearch },
];

/** The sidebar for a role: only the pages it may open. */
export function adminNavFor(role: unknown): { overview: AdminNavItem[]; sections: AdminNavSection[] } {
  if (isWarehouseOnly(role)) return { overview: [], sections: [{ label: 'Warehouse', icon: Warehouse, items: warehouseItems }] };
  const allowed = (items: AdminNavItem[]) => items
    .filter((item) => canOpenAdminPath(role, item.href))
    // SUPPORT gets one tab of Settings, so its link says which.
    .map((item) => (item.href === '/admin/settings' && !isAdminRole(role) ? { ...item, label: 'Address verification' } : item));
  return {
    overview: allowed(overviewItems),
    sections: adminSections.map((section) => ({ ...section, items: allowed(section.items) })).filter((section) => section.items.length > 0),
  };
}

export function isNavItemActive(item: Pick<AdminNavItem, 'href' | 'exact'>, pathname: string): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/* ---------- Header breadcrumb ---------- */

const ALL_ITEMS: AdminNavItem[] = [
  ...overviewItems,
  ...adminSections.flatMap((section) => section.items),
  ...warehouseItems,
];

/* Routes whose child segment is a record id/slug rather than a named page. */
const DETAIL_PARENTS = ['/admin/orders', '/admin/warehouse/orders', '/admin/pages', '/admin/blog'];

const humanize = (segment: string) => {
  const text = decodeURIComponent(segment).replace(/[-_]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
};

/** Returns breadcrumb labels for an admin path, e.g. ["Inventory", "Near expiry"]. */
export function getAdminBreadcrumb(pathname: string | null): string[] {
  if (!pathname) return [];
  const clean = pathname.replace(/\/+$/, '') || '/';
  // Longest href that matches the path wins (prefix match, ignoring `exact`).
  const match = ALL_ITEMS
    .filter((item) => clean === item.href || clean.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

  if (!match) {
    const segments = clean.split('/').filter(Boolean).slice(1);
    return segments.length ? segments.map(humanize) : ['Dashboard'];
  }

  const rest = clean.slice(match.href.length).split('/').filter(Boolean);
  if (!rest.length) return [match.label];
  if (DETAIL_PARENTS.includes(match.href) && rest[0] !== 'new') return [match.label, 'Details'];
  return [match.label, ...rest.map(humanize)];
}
