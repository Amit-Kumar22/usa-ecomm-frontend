'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, LifeBuoy, Package, Warehouse, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseRole, normalizeRole } from '../../lib/authHelpers';

type SidebarItem = { href: string; label: string; exact?: boolean };
type SidebarGroup = { key: string; label: string; icon?: ReactNode; items: SidebarItem[] };

const catalogItems: SidebarItem[] = [
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/collections', label: 'Collections' },
  { href: '/admin/media', label: 'Media' },
];

const inventoryItems: SidebarItem[] = [
  { href: '/admin/inventory', label: 'Stock Dashboard' },
  { href: '/admin/inventory/stock', label: 'Stock Overview' },
  { href: '/admin/inventory/batches', label: 'Batches' },
  { href: '/admin/inventory/movements', label: 'Inventory Ledger' },
  { href: '/admin/inventory/adjustments', label: 'Adjustment Approvals' },
  { href: '/admin/inventory/near-expiry', label: 'Near Expiry' },
  { href: '/admin/inventory/warehouses', label: 'Warehouses' },
];

const purchaseItems: SidebarItem[] = [
  { href: '/admin/procurement/purchase-orders', label: 'Purchase Orders' },
  { href: '/admin/procurement/suppliers', label: 'Suppliers' },
];

const shippingItems: SidebarItem[] = [
  { href: '/admin/shipping/zones', label: 'Shipping Zones' },
  { href: '/admin/shipping/rates', label: 'Shipping Rates' },
];

const marketingItems: SidebarItem[] = [
  { href: '/admin/coupons', label: 'Coupons' },
];

const supportItems: SidebarItem[] = [
  { href: '/admin/issues', label: 'All Issues', exact: true },
  { href: '/admin/issues/open', label: 'Open Issues', exact: true },
  { href: '/admin/issues/refund-approved', label: 'Refund Approved', exact: true },
  { href: '/admin/issues/reship-approved', label: 'Reship Approved', exact: true },
  { href: '/admin/issues/rejected', label: 'Rejected', exact: true },
];

const warehouseItems: SidebarItem[] = [
  { href: '/admin/warehouse', label: 'Fulfillment Dashboard', exact: true },
  { href: '/admin/warehouse/orders', label: 'Fulfillment Queue' },
  { href: '/admin/warehouse/shipments', label: 'Shipments' },
  { href: '/admin/warehouse/purchase-orders', label: 'Purchase Orders' },
  { href: '/admin/warehouse/goods-receipts', label: 'Goods Receipts' },
  { href: '/admin/warehouse/stock', label: 'Stock Lookup' },
  { href: '/admin/inventory/batches', label: 'Batch Management' },
  { href: '/admin/inventory/adjustments', label: 'Stock Adjustments' },
];

const salesItems: SidebarItem[] = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/payments', label: 'Payments' },
];

const financeItems: SidebarItem[] = [
  { href: '/admin/duties', label: 'Duties & Sales Tax' },
];

const customersItems: SidebarItem[] = [
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/customers', label: 'Customers' },
];

function getActiveGroup(pathname: string): string | null {
  if (!pathname) return null;
  if (
    pathname.startsWith('/admin/products') ||
    pathname.startsWith('/admin/categories') ||
    pathname.startsWith('/admin/collections') ||
    pathname.startsWith('/admin/media')
  ) return 'catalog';
  if (pathname.startsWith('/admin/inventory')) return 'inventory';
  if (pathname.startsWith('/admin/procurement')) return 'purchase';
  if (pathname.startsWith('/admin/shipping')) return 'shipping';
  if (pathname.startsWith('/admin/coupons')) return 'marketing';
  if (pathname.startsWith('/admin/warehouse')) return 'warehouse';
  if (pathname.startsWith('/admin/issues')) return 'support';
  if (pathname.startsWith('/admin/orders') || pathname.startsWith('/admin/payments')) return 'sales';
  if (pathname.startsWith('/admin/duties')) return 'finance';
  if (pathname.startsWith('/admin/users') || pathname.startsWith('/admin/customers')) return 'customers';
  return null;
}

export default function AdminSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { isAdmin, isStaff, user } = useAuth();
  const limited = isStaff && !isAdmin;
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);
  const warehouseOnly = !isAdmin && normalizeRole(user?.role) === 'WAREHOUSE_STAFF';
  const [openGroup, setOpenGroup] = useState<string | null>(() => getActiveGroup(pathname));
  const navRef = useRef<HTMLElement | null>(null);
  const isLinkActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const activeGroup = getActiveGroup(pathname);

  useEffect(() => {
    setOpenGroup(getActiveGroup(pathname));
  }, [pathname]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const timeout = window.setTimeout(() => {
      const navBounds = nav.getBoundingClientRect();
      const padding = 12;

      const activeLink =
        nav.querySelector<HTMLElement>('.admin-nav-dropdown.is-open .admin-nav-sublink.active') ||
        nav.querySelector<HTMLElement>(':scope > a.active');

      if (activeLink) {
        const activeBounds = activeLink.getBoundingClientRect();
        if (activeBounds.top < navBounds.top + padding) {
          nav.scrollTop -= navBounds.top + padding - activeBounds.top;
        } else if (activeBounds.bottom > navBounds.bottom - padding) {
          nav.scrollTop += activeBounds.bottom - (navBounds.bottom - padding);
        }
      }

      const openMenu = nav.querySelector<HTMLElement>('.admin-nav-dropdown.is-open .admin-nav-dropdown-menu');
      if (openMenu) {
        const bounds = openMenu.getBoundingClientRect();
        const overflowBottom = bounds.bottom - (navBounds.bottom - padding);
        if (overflowBottom > 0) nav.scrollTop += overflowBottom;
      }
    }, 260);

    return () => window.clearTimeout(timeout);
  }, [open, openGroup]);

  const renderGroup = (group: SidebarGroup) => {
    const isOpen = openGroup === group.key;
    return (
      <div
        key={group.key}
        className={`admin-nav-group admin-nav-dropdown ${isOpen ? 'is-open' : ''}`}
      >
        <button
          type="button"
          className={`admin-nav-trigger ${isOpen && activeGroup === group.key ? 'active' : ''}`}
          aria-expanded={isOpen}
          aria-controls={`admin-nav-${group.key}`}
          onClick={() => setOpenGroup((current) => (current === group.key ? null : group.key))}
        >
          <span>
            {group.icon}
            {group.label}
          </span>
          <ChevronDown size={16} className="admin-nav-chevron" />
        </button>
        <div className="admin-nav-dropdown-menu" id={`admin-nav-${group.key}`}>
          <div className="admin-nav-dropdown-inner">
            {group.items.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className={`admin-nav-sublink ${(
                  it.exact ? pathname === it.href : isLinkActive(it.href)
                ) ? 'active' : ''}`}
              >
                {it.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const warehouseGroup: SidebarGroup = {
    key: 'warehouse',
    label: 'Warehouse',
    icon: <Warehouse size={16} />,
    items: warehouseItems,
  };

  const supportGroup: SidebarGroup = {
    key: 'support',
    label: 'Customer Support',
    icon: <LifeBuoy size={16} />,
    items: supportItems,
  };

  const adminGroups: SidebarGroup[] = [
    { key: 'catalog', label: 'Catalog', items: catalogItems },
    { key: 'inventory', label: 'Inventory', icon: <Package size={16} />, items: inventoryItems },
    { key: 'purchase', label: 'Purchase', items: purchaseItems },
    { key: 'shipping', label: 'Shipping', items: shippingItems },
    { key: 'marketing', label: 'Marketing', items: marketingItems },
    warehouseGroup,
    supportGroup,
    { key: 'sales', label: 'Sales', items: salesItems },
    { key: 'finance', label: 'Finance', items: financeItems },
    { key: 'customers', label: 'Users & Customers', items: customersItems },
  ];

  return (
    <aside className={`admin-sidebar ${open ? 'is-open' : ''}`}>
      <div className="admin-sidebar-head">
        <div className="admin-brand"><span className="brand-mark small">BB</span><b>Admin</b></div>
        <button type="button" className="admin-sidebar-close" onClick={onClose} aria-label="Close navigation">
          <X size={18} />
        </button>
      </div>
      <nav
        ref={navRef}
        className="admin-sidebar-nav"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) onClose?.();
        }}
      >
        {limited ? (
          <>
            {canWarehouse && renderGroup(warehouseGroup)}
            {!warehouseOnly && (
              <Link
                href="/admin/orders"
                className={pathname === '/admin/orders' ? 'active' : ''}
              >
                Orders
              </Link>
            )}
            {!warehouseOnly && renderGroup(supportGroup)}
            {!warehouseOnly && (
              <Link
                href="/admin/users"
                className={pathname === '/admin/users' ? 'active' : ''}
              >
                Users
              </Link>
            )}
          </>
        ) : (
          <>
            <Link
              href="/admin/dashboard"
              className={isLinkActive('/admin/dashboard') ? 'active' : ''}
            >
              Dashboard
            </Link>
            <Link
              href="/admin/banners"
              className={isLinkActive('/admin/banners') ? 'active' : ''}
            >
              Banners
            </Link>

            {adminGroups.map(renderGroup)}

            <Link
              href="/admin/reports"
              className={isLinkActive('/admin/reports') ? 'active' : ''}
            >
              Reports
            </Link>
            <Link
              href="/admin/settings"
              className={isLinkActive('/admin/settings') ? 'active' : ''}
            >
              Settings
            </Link>
          </>
        )}
      </nav>
      <div className="admin-sidebar-foot">
        <Link className="admin-back" href="/">Back to store</Link>
      </div>
    </aside>
  );
}
