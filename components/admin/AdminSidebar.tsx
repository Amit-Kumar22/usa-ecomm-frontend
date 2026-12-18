'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft, ChevronDown, ClipboardList, LifeBuoy, ShoppingCart, Users, Warehouse, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isWarehouseRole, normalizeRole } from '../../lib/authHelpers';
import {
  adminSections,
  isNavItemActive,
  issueItems,
  notificationItems,
  overviewItems,
  warehouseItems,
  type AdminNavItem,
  type AdminNavSection,
} from './adminNav';
import styles from './AdminSidebar.module.css';

const SIDEBAR_SCROLL_KEY = 'admin-sidebar-scroll-top';

function displayRole(role: unknown): string {
  const normalized = normalizeRole(role);
  if (!normalized) return 'Admin';
  return normalized
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const sectionId = (label: string) => `admin-nav-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

export default function AdminSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname() || '';
  const navRef = useRef<HTMLElement>(null);
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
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

  const sections = useMemo<AdminNavSection[]>(() => (
    limited
      ? [
      ...(canWarehouse ? [{ label: 'Warehouse', icon: Warehouse, items: warehouseItems }] : []),
      ...(!warehouseOnly ? [
        {
          label: 'Sales',
          icon: ShoppingCart,
          collapsible: true,
          items: [{ href: '/admin/orders', label: 'Orders', icon: ClipboardList }],
        },
        { label: 'Customer support', icon: LifeBuoy, items: [...issueItems, ...notificationItems] },
        {
          label: 'Users',
          icon: Users,
          items: [{ href: '/admin/users', label: 'Users & audit', icon: Users }],
        },
      ] : []),
      ]
      : adminSections
  ), [limited, canWarehouse, warehouseOnly]);

  const sectionHasActive = (section: AdminNavSection) => (
    section.items.some((item) => isNavItemActive(item, pathname))
  );

  // Auto-expand the group that contains the current page (others keep their state).
  useEffect(() => {
    const activeSection = sections.find((section) => section.collapsible && sectionHasActive(section));
    if (!activeSection) return;
    setOpenSections((current) => {
      if (current.has(activeSection.label)) return current;
      const next = new Set(current);
      next.add(activeSection.label);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, sections]);

  const toggleSection = (label: string) => {
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const renderSidebarLink = (item: AdminNavItem) => {
    const active = isNavItemActive(item, pathname);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`${styles.link} ${active ? styles.active : ''}`}
        aria-current={active ? 'page' : undefined}
        title={item.label}
      >
        <Icon size={15} strokeWidth={1.9} className={styles.linkIcon} aria-hidden="true" />
        <span className={styles.linkLabel}>{item.label}</span>
      </Link>
    );
  };

  return (
    <aside
      className={`admin-sidebar ${styles.sidebar} ${open ? 'is-open' : ''}`}
      aria-label="Admin sidebar"
    >
      <div className={`admin-sidebar-head ${styles.sidebarHead}`}>
        <Link
          href={limited ? (warehouseOnly ? '/admin/warehouse' : '/admin/orders') : '/admin/dashboard'}
          className={`admin-brand ${styles.brand}`}
          onClick={() => onClose?.()}
        >
          <span className={`brand-mark small ${styles.brandMark}`} aria-hidden="true">BB</span>
          <span className={styles.brandText}>
            <b>Bihari Bazaar</b>
            <small>Admin panel</small>
          </span>
        </Link>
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
          const id = sectionId(section.label);
          const SectionIcon = section.icon;
          if (!section.collapsible) {
            return (
              <div className={styles.section} key={section.label}>
                <h2 className={styles.sectionTitle}>{section.label}</h2>
                {section.items.map(renderSidebarLink)}
              </div>
            );
          }

          const sectionOpen = openSections.has(section.label);
          const containsActive = sectionHasActive(section);
          return (
            <div className={styles.section} key={section.label}>
              <button
                type="button"
                className={[
                  styles.sectionTitleButton,
                  sectionOpen ? styles.sectionTitleOpen : '',
                  containsActive ? styles.sectionTitleCurrent : '',
                ].join(' ')}
                onClick={() => toggleSection(section.label)}
                aria-expanded={sectionOpen}
                aria-controls={id}
                title={sectionOpen ? `Collapse ${section.label}` : `Expand ${section.label}`}
              >
                {SectionIcon && (
                  <SectionIcon size={15} strokeWidth={1.9} className={styles.sectionIcon} aria-hidden="true" />
                )}
                <span className={styles.sectionLabel}>{section.label}</span>
                {!sectionOpen && containsActive && (
                  <span className={styles.activeDot} aria-label="Contains current page" />
                )}
                {!sectionOpen && (
                  <span className={styles.sectionCount} aria-hidden="true">{section.items.length}</span>
                )}
                <ChevronDown
                  size={15}
                  className={`${styles.sectionChevron} ${sectionOpen ? styles.sectionChevronOpen : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div
                id={id}
                className={`${styles.sectionItems} ${sectionOpen ? styles.sectionItemsOpen : ''}`}
                aria-hidden={!sectionOpen}
              >
                <div className={styles.sectionItemsInner}>
                  {section.items.map(renderSidebarLink)}
                </div>
              </div>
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
        <Link className={`admin-back ${styles.storeLink}`} href="/">
          <ArrowLeft size={13} aria-hidden="true" /> Back to store
        </Link>
      </div>
    </aside>
  );
}
