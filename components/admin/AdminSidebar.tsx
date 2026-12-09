'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseRole, normalizeRole } from '../../lib/authHelpers';
import styles from './AdminSidebar.module.css';

type SidebarItem = { href: string; label: string; exact?: boolean };
type SidebarSection = { label: string; items: SidebarItem[] };

const adminSections: SidebarSection[] = [
  {
    label: 'Overview',
    items: [
      { href: '/admin/dashboard', label: 'Dashboard' },
      { href: '/admin/reports', label: 'Reports' },
    ],
  },
  {
    label: 'Sales',
    items: [
      { href: '/admin/orders', label: 'Orders' },
      { href: '/admin/payments', label: 'Payments' },
      { href: '/admin/issues', label: 'Problem reports', exact: true },
      { href: '/admin/issues/open', label: 'Open reports', exact: true },
      { href: '/admin/issues/refund-approved', label: 'Refund approved', exact: true },
      { href: '/admin/issues/reship-approved', label: 'Reship approved', exact: true },
      { href: '/admin/issues/rejected', label: 'Rejected reports', exact: true },
    ],
  },
  {
    label: 'Reviews',
    items: [
      { href: '/admin/reviews', label: 'Reviews' },
    ],
  },
  {
    label: 'Catalog & stock',
    items: [
      { href: '/admin/products', label: 'Products' },
      { href: '/admin/media', label: 'Media' },
      { href: '/admin/inventory', label: 'Inventory' },
      { href: '/admin/procurement', label: 'Suppliers & POs', exact: true },
      { href: '/admin/procurement/purchase-orders', label: 'Purchase orders' },
    ],
  },
  {
    label: 'Setup',
    items: [
      { href: '/admin/shipping/zones', label: 'Shipping zones' },
      { href: '/admin/shipping/rates', label: 'Shipping rates' },
      { href: '/admin/duties', label: 'Duties & tax' },
      { href: '/admin/coupons', label: 'Coupons' },
      { href: '/admin/pages', label: 'Content pages' },
      { href: '/admin/settings', label: 'Settings' },
      { href: '/admin/users', label: 'Users & audit' },
      { href: '/admin/customers', label: 'Customers' },
      { href: '/admin/warehouse', label: 'Warehouse app' },
    ],
  },
];

const issueItems: SidebarItem[] = [
  { href: '/admin/issues', label: 'Problem reports', exact: true },
  { href: '/admin/issues/open', label: 'Open reports', exact: true },
  { href: '/admin/issues/refund-approved', label: 'Refund approved', exact: true },
  { href: '/admin/issues/reship-approved', label: 'Reship approved', exact: true },
  { href: '/admin/issues/rejected', label: 'Rejected reports', exact: true },
];

const warehouseItems: SidebarItem[] = [
  { href: '/admin/warehouse', label: 'Warehouse app', exact: true },
  { href: '/admin/warehouse/orders', label: 'Fulfillment queue' },
  { href: '/admin/warehouse/shipments', label: 'Shipments' },
  { href: '/admin/warehouse/purchase-orders', label: 'Purchase orders' },
  { href: '/admin/warehouse/goods-receipts', label: 'Goods receipts' },
  { href: '/admin/warehouse/stock', label: 'Stock lookup' },
  { href: '/admin/inventory/batches', label: 'Batch management' },
  { href: '/admin/inventory/adjustments', label: 'Stock adjustments' },
];

function displayRole(role: unknown): string {
  const normalized = normalizeRole(role);
  if (!normalized) return 'Admin';
  return normalized
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export default function AdminSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const [overviewOpen, setOverviewOpen] = useState(true);
  const { isAdmin, isStaff, user } = useAuth();
  const limited = isStaff && !isAdmin;
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);
  const warehouseOnly = !isAdmin && normalizeRole(user?.role) === 'WAREHOUSE_STAFF';

  const sections: SidebarSection[] = limited
    ? [
      ...(canWarehouse ? [{ label: 'Warehouse', items: warehouseItems }] : []),
      ...(!warehouseOnly ? [
        {
          label: 'Sales',
          items: [{ href: '/admin/orders', label: 'Orders' }],
        },
        { label: 'Customer support', items: issueItems },
        {
          label: 'Users',
          items: [{ href: '/admin/users', label: 'Users & audit' }],
        },
      ] : []),
    ]
    : adminSections;

  const isLinkActive = (item: SidebarItem) => (
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <aside className={`admin-sidebar ${styles.sidebar} ${open ? 'is-open' : ''}`}>
      <div className={`admin-sidebar-head ${styles.sidebarHead}`}>
        <div className={`admin-brand ${styles.brand}`}>
          <span className={`brand-mark small ${styles.brandMark}`} aria-hidden="true">BB</span>
          <span className={styles.brandText}>
            <b>Bihari Bazaar</b>
            <small>Admin panel</small>
          </span>
        </div>
        <button
          type="button"
          className={`admin-sidebar-close ${styles.closeButton}`}
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <nav
        className={`admin-sidebar-nav ${styles.nav}`}
        aria-label="Admin navigation"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) onClose?.();
        }}
      >
        {sections.map((section) => (
          <div className={styles.section} key={section.label}>
            {section.label === 'Overview' ? (
              <>
                <button
                  type="button"
                  className={styles.sectionTitleButton}
                  onClick={() => setOverviewOpen((current) => !current)}
                  aria-expanded={overviewOpen}
                  aria-controls="overview-section-items"
                >
                  <span>{section.label}</span>
                  <ChevronDown
                    size={12}
                    className={`${styles.sectionChevron} ${overviewOpen ? styles.sectionChevronOpen : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {overviewOpen && (
                  <div id="overview-section-items" className={styles.sectionItems}>
                    {section.items.map((item) => {
                      const active = isLinkActive(item);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`${styles.link} ${active ? styles.active : ''}`}
                          aria-current={active ? 'page' : undefined}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2
                  className={`${styles.sectionTitle} ${section.label === 'Sales' ? styles.salesTitle : ''}`}
                >
                  {section.label}
                </h2>
                {section.items.map((item) => {
                  const active = isLinkActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`${styles.link} ${active ? styles.active : ''}`}
                      aria-current={active ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </>
            )}
          </div>
        ))}
      </nav>

      <div className={`admin-sidebar-foot ${styles.sidebarFoot}`}>
        <div className={styles.identity}>
          <span>Signed in as</span>
          <strong title={user?.email || undefined}>{user?.email || user?.fullName || 'Admin'}</strong>
          <small>{displayRole(user?.role)}</small>
        </div>
        <Link className={`admin-back ${styles.storeLink}`} href="/">Back to store</Link>
      </div>
    </aside>
  );
}
