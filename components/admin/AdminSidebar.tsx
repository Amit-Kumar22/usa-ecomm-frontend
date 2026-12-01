'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/banners', label: 'Banners' },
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

const otherItems = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/suppliers', label: 'Suppliers' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar">
      <div className="admin-brand"><span className="brand-mark small">BB</span><b>Admin</b></div>
      <nav>
        {items.map((it) => (
          <Link key={it.href} href={it.href} className={pathname === it.href ? 'active' : ''}>{it.label}</Link>
        ))}

        <div className="admin-nav-group">
          <div className="admin-nav-label">Inventory</div>
          {inventoryItems.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className={`admin-nav-sublink ${pathname === it.href ? 'active' : ''}`}
            >
              {it.label}
            </Link>
          ))}
        </div>

        {otherItems.map((it) => (
          <Link key={it.href} href={it.href} className={pathname === it.href ? 'active' : ''}>{it.label}</Link>
        ))}
      </nav>
      <Link className="admin-back" href="/">← Back to store</Link>
    </aside>
  );
}
