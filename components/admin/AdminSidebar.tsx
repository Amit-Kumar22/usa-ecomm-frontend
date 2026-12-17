'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseRole, normalizeRole } from '../../lib/authHelpers';
import styles from './AdminSidebar.module.css';

const SIDEBAR_SCROLL_KEY = 'admin-sidebar-scroll-top';

type SidebarItem = { href: string; label: string; exact?: boolean };
type SidebarSection = { label: string; items: SidebarItem[]; collapsible?: boolean };

const adminSections: SidebarSection[] = [
  {
    label: 'Sales',
    collapsible: true,
    items: [
      { href: '/admin/orders', label: 'Orders' },
      { href: '/admin/payments', label: 'Payments' },
      { href: '/admin/issues', label: 'Problem reports', exact: true },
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
    collapsible: true,
    items: [
      { href: '/admin/products', label: 'Products' },
      { href: '/admin/inventory', label: 'Inventory' },
      { href: '/admin/procurement', label: 'Suppliers & POs', exact: true },
    ],
  },
  {
    label: 'Setup',
    items: [
      { href: '/admin/shipping/zones', label: 'Shipping zones' },
      { href: '/admin/shipping/rates', label: 'Shipping rates' },
      { href: '/admin/duties', label: 'Duties & tax' },
      { href: '/admin/coupons', label: 'Coupons' },
      { href: '/admin/settings', label: 'Settings' },
      { href: '/admin/users', label: 'Users & audit' },
      { href: '/admin/customers', label: 'Customers' },
      { href: '/admin/warehouse', label: 'Warehouse app' },
    ],
  },
  {
    label: 'Project Settings',
    collapsible: true,
    items: [
      { href: '/admin/banners', label: 'Banner' },
      { href: '/admin/media', label: 'Media' },
      { href: '/admin/pages', label: 'Content Page' },
    ],
  },
];

const overviewItems: SidebarItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/reports', label: 'Reports' },
];

const issueItems: SidebarItem[] = [
  { href: '/admin/issues', label: 'Problem reports', exact: true },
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
  const navRef = useRef<HTMLElement>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const { isAdmin, isStaff, user } = useAuth();
  const limited = isStaff && !isAdmin;
  const canWarehouse = isAdmin || isWarehouseRole(user?.role);
  const warehouseOnly = !isAdmin && normalizeRole(user?.role) === 'WAREHOUSE_STAFF';

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const savedScrollTop = Number(window.sessionStorage.getItem(SIDEBAR_SCROLL_KEY));
    if (Number.isFinite(savedScrollTop)) nav.scrollTop = savedScrollTop;

    const saveScrollPosition = () => {
      window.sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(nav.scrollTop));
    };
    nav.addEventListener('scroll', saveScrollPosition, { passive: true });

    return () => nav.removeEventListener('scroll', saveScrollPosition);
  }, []);

  const sections = useMemo<SidebarSection[]>(() => (
    limited
      ? [
      ...(canWarehouse ? [{ label: 'Warehouse', items: warehouseItems }] : []),
      ...(!warehouseOnly ? [
        {
          label: 'Sales',
          collapsible: true,
          items: [{ href: '/admin/orders', label: 'Orders' }],
        },
        { label: 'Customer support', items: issueItems },
        {
          label: 'Users',
          items: [{ href: '/admin/users', label: 'Users & audit' }],
        },
      ] : []),
      ]
      : adminSections
  ), [limited, canWarehouse, warehouseOnly]);

  const isLinkActive = (item: SidebarItem) => (
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  useEffect(() => {
    const activeSection = sections.find(
      (section) => section.collapsible && section.items.some((item) => (
        item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`)
      )),
    );
    if (activeSection) setOpenSection(activeSection.label);
  }, [pathname, sections]);

  const isSectionOpen = (label: string) => openSection === label;
  const toggleSection = (label: string) => {
    setOpenSection((current) => current === label ? null : label);
  };

  const renderSidebarLink = (item: SidebarItem) => {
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
  };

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
        ref={navRef}
        className={`admin-sidebar-nav ${styles.nav}`}
        aria-label="Admin navigation"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) {
            const nav = navRef.current;
            if (nav) {
              window.sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(nav.scrollTop));
            }
            onClose?.();
          }
        }}
      >
        {!limited && (
          <div className={styles.section}>
            {overviewItems.map(renderSidebarLink)}
          </div>
        )}
        {sections.map((section) => {
          const sectionOpen = isSectionOpen(section.label);
          return (
            <div className={styles.section} key={section.label}>
              {section.collapsible ? (
                <>
                  <button
                    type="button"
                    className={`${styles.sectionTitleButton} ${sectionOpen ? styles.sectionTitleOpen : ''}`}
                    onClick={() => toggleSection(section.label)}
                    aria-expanded={sectionOpen}
                    aria-controls={`${section.label}-items`}
                  >
                    <span>{section.label}</span>
                    <ChevronDown
                      size={14}
                      className={`${styles.sectionChevron} ${sectionOpen ? styles.sectionChevronOpen : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id={`${section.label}-items`}
                    className={`${styles.sectionItems} ${sectionOpen ? styles.sectionItemsOpen : ''}`}
                    aria-hidden={!sectionOpen}
                  >
                    <div className={styles.sectionItemsInner}>
                      {section.items.map(renderSidebarLink)}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2
                    className={`${styles.sectionTitle} ${section.label === 'Sales' ? styles.salesTitle : ''}`}
                  >
                    {section.label}
                  </h2>
                  {section.items.map(renderSidebarLink)}
                </>
              )}
            </div>
          );
        })}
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
