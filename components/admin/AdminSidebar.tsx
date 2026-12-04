'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Package, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

const items = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/banners', label: 'Banners' },
];

const catalogItems = [
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/collections', label: 'Collections' },
  { href: '/admin/media', label: 'Media' },
];

const inventoryItems = [
  { href: '/admin/inventory', label: 'Stock Dashboard' },
  { href: '/admin/inventory/stock', label: 'Stock Overview' },
  { href: '/admin/inventory/batches', label: 'Batches' },
  { href: '/admin/inventory/movements', label: 'Inventory Ledger' },
  { href: '/admin/inventory/adjustments', label: 'Adjustment Approvals' },
  { href: '/admin/inventory/near-expiry', label: 'Near Expiry' },
  { href: '/admin/inventory/warehouses', label: 'Warehouses' },
];

const procurementItems = [
  { href: '/admin/procurement/purchase-orders', label: 'Purchase Orders' },
  { href: '/admin/procurement/suppliers', label: 'Suppliers' },
];

const marketingItems = [
  { href: '/admin/coupons', label: 'Coupons' },
];

const otherItems = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/payments', label: 'Payments' },
  { href: '/admin/duties', label: 'Duties & Sales Tax' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function AdminSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { isAdmin, isStaff } = useAuth();
  const limited = isStaff && !isAdmin;
  const inventoryActive = pathname.startsWith('/admin/inventory');
  const procurementActive = pathname.startsWith('/admin/procurement');
  const catalogActive =
    pathname.startsWith('/admin/products') ||
    pathname.startsWith('/admin/categories') ||
    pathname.startsWith('/admin/collections') ||
    pathname.startsWith('/admin/media');
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [procurementOpen, setProcurementOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [marketingOpen, setMarketingOpen] = useState(false);
  const isLinkActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const marketingActive = pathname.startsWith('/admin/coupons');

  useEffect(() => {
    if (
      pathname.startsWith('/admin/products') ||
      pathname.startsWith('/admin/categories') ||
      pathname.startsWith('/admin/collections') ||
      pathname.startsWith('/admin/media')
    ) {
      setCatalogOpen(false);
    }
    if (pathname.startsWith('/admin/inventory')) {
      setInventoryOpen(false);
    }
    if (pathname.startsWith('/admin/procurement')) {
      setProcurementOpen(false);
    }
    if (pathname.startsWith('/admin/coupons')) {
      setMarketingOpen(false);
    }
  }, [pathname]);

  return (
    <aside className={`admin-sidebar ${open ? 'is-open' : ''}`}>
      <button type="button" className="admin-sidebar-close" onClick={onClose} aria-label="Close navigation">
        <X size={18} />
      </button>
      <div className="admin-brand"><span className="brand-mark small">BB</span><b>Admin</b></div>
      <nav onClick={(event) => {
        if ((event.target as HTMLElement).closest('a')) onClose?.();
      }}>
        {limited ? (
          <Link
            href="/admin/orders"
            className={pathname === '/admin/orders' ? 'active' : ''}
          >
            Orders
          </Link>
        ) : (
          <>
            {items.map((it) => (
              <Link key={it.href} href={it.href} className={isLinkActive(it.href) ? 'active' : ''}>{it.label}</Link>
            ))}

            <div className={`admin-nav-group admin-nav-dropdown ${catalogOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className={`admin-nav-trigger ${catalogOpen && catalogActive ? 'active' : ''}`}
                aria-expanded={catalogOpen}
                onClick={() => setCatalogOpen((open) => !open)}
              >
                <span>Catalog</span>
                <ChevronDown size={16} className="admin-nav-chevron" />
              </button>
              <div className="admin-nav-dropdown-menu">
                {catalogItems.map((it) => (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={`admin-nav-sublink ${isLinkActive(it.href) ? 'active' : ''}`}
                  >
                    {it.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className={`admin-nav-group admin-nav-dropdown ${inventoryOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className={`admin-nav-trigger ${inventoryOpen && inventoryActive ? 'active' : ''}`}
                aria-expanded={inventoryOpen}
                onClick={() => setInventoryOpen((open) => !open)}
              >
                <span><Package size={16} /> Inventory</span>
                <ChevronDown size={16} className="admin-nav-chevron" />
              </button>
              <div className="admin-nav-dropdown-menu">
              {inventoryItems.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`admin-nav-sublink ${isLinkActive(it.href) ? 'active' : ''}`}
                >
                  {it.label}
                </Link>
              ))}
              </div>
            </div>

            <div className={`admin-nav-group admin-nav-dropdown ${procurementOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className={`admin-nav-trigger ${procurementOpen && procurementActive ? 'active' : ''}`}
                aria-expanded={procurementOpen}
                onClick={() => setProcurementOpen((open) => !open)}
              >
                <span>Procurement</span>
                <ChevronDown size={16} className="admin-nav-chevron" />
              </button>
              <div className="admin-nav-dropdown-menu">
                {procurementItems.map((it) => (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={`admin-nav-sublink ${isLinkActive(it.href) ? 'active' : ''}`}
                  >
                    {it.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className={`admin-nav-group admin-nav-dropdown ${marketingOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className={`admin-nav-trigger ${marketingOpen && marketingActive ? 'active' : ''}`}
                aria-expanded={marketingOpen}
                onClick={() => setMarketingOpen((open) => !open)}
              >
                <span>Marketing</span>
                <ChevronDown size={16} className="admin-nav-chevron" />
              </button>
              <div className="admin-nav-dropdown-menu">
                {marketingItems.map((it) => (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={`admin-nav-sublink ${isLinkActive(it.href) ? 'active' : ''}`}
                  >
                    {it.label}
                  </Link>
                ))}
              </div>
            </div>

            {otherItems.map((it) => (
              <Link key={it.href} href={it.href} className={isLinkActive(it.href) ? 'active' : ''}>{it.label}</Link>
            ))}
          </>
        )}
      </nav>
      <Link className="admin-back" href="/">Back to store</Link>
    </aside>
  );
}
