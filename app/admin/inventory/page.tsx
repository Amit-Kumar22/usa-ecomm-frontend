'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminBackButton from '../../../components/admin/AdminBackButton';
import { useAuth } from '../../../context/AuthContext';
import { stockService } from '../../../services/inventory/stock.service';
import { nearExpiryService } from '../../../services/inventory/near-expiry.service';
import { adjustmentService } from '../../../services/inventory/adjustment.service';
import { movementService } from '../../../services/inventory/movement.service';
import type { InventoryStockItem, InventoryBatch, InventoryAdjustment, InventoryMovement } from '../../../types/inventory.types';

// Same sections and links as before; only their presentation changed.
const INVENTORY_TABS = [
  { href: '/admin/inventory', label: 'Stock by variant', showPending: false },
  { href: '/admin/inventory/batches', label: 'Batches & expiry', showPending: false },
  { href: '/admin/inventory/adjustments', label: 'Approvals', showPending: true },
  { href: '/admin/inventory/movements', label: 'Movements', showPending: false },
];

function StockDashboardInner() {
  const { accessToken } = useAuth();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [stockItems, setStockItems] = useState<InventoryStockItem[]>([]);
  const [totalSkus, setTotalSkus] = useState(0);
  const [totalOnHand, setTotalOnHand] = useState(0);
  const [totalReserved, setTotalReserved] = useState(0);
  const [totalSellable, setTotalSellable] = useState(0);
  const [totalDamaged, setTotalDamaged] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);

  const [nearExpiry, setNearExpiry] = useState<InventoryBatch[]>([]);
  const [nearExpiryCount, setNearExpiryCount] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState<InventoryAdjustment[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [recentMovements, setRecentMovements] = useState<InventoryMovement[]>([]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const [stockRes, nearRes, adjRes, movRes] = await Promise.all([
        stockService.list({ page: 0, size: 100 }, accessToken),
        nearExpiryService.list({ days: 30, page: 0, size: 10 }, accessToken),
        adjustmentService.list({ status: 'PENDING_APPROVAL', page: 0, size: 10, sort: 'createdAt,DESC' }, accessToken),
        movementService.list({ page: 0, size: 10, sort: 'occurredAt,DESC' }, accessToken),
      ]);

      const items = stockRes?.content ?? [];
      setStockItems(items);
      setTotalSkus(stockRes?.totalElements ?? items.length);
      setTotalOnHand(items.reduce((s, i) => s + (i.onHand || 0), 0));
      setTotalReserved(items.reduce((s, i) => s + (i.reserved || 0), 0));
      setTotalSellable(items.reduce((s, i) => s + (i.sellable || 0), 0));
      setTotalDamaged(items.reduce((s, i) => s + (i.damaged || 0), 0));
      setLowStockCount(items.filter((i) => i.stockStatus === 'LOW_STOCK' || i.stockStatus === 'OUT_OF_STOCK').length);

      setNearExpiry(nearRes?.content ?? []);
      setNearExpiryCount(nearRes?.totalElements ?? (nearRes?.content?.length ?? 0));

      setPendingApprovals(adjRes?.content ?? []);
      setPendingCount(adjRes?.totalElements ?? (adjRes?.content?.length ?? 0));

      setRecentMovements(movRes?.content ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    window.addEventListener('warehouse:inventory-changed', load);
    return () => window.removeEventListener('warehouse:inventory-changed', load);
  }, [load]);

  const lowStockItems = stockItems.filter((i) => i.stockStatus === 'LOW_STOCK' || i.stockStatus === 'OUT_OF_STOCK').slice(0, 8);

  const kpis = [
    { label: 'Total SKUs', value: totalSkus },
    { label: 'On-Hand Stock', value: totalOnHand },
    { label: 'Reserved Stock', value: totalReserved },
    { label: 'Sellable Stock', value: totalSellable },
    { label: 'Damaged Stock', value: totalDamaged },
    { label: 'Low Stock Items', value: lowStockCount },
    { label: 'Near Expiry Batches', value: nearExpiryCount },
    { label: 'Pending Approvals', value: pendingCount },
  ];

  const quickLinks = [
    { href: '/admin/inventory/stock', label: 'Stock Overview' },
    { href: '/admin/inventory/batches', label: 'Batches' },
    { href: '/admin/inventory/movements', label: 'Inventory Ledger' },
    { href: '/admin/inventory/adjustments', label: 'Adjustment Approvals' },
    { href: '/admin/inventory/near-expiry', label: 'Near Expiry' },
    { href: '/admin/inventory/warehouses', label: 'Warehouses' },
  ];

  return (
    <>
      <header className="admin-page-head">
        <h1 className="page-title">Inventory</h1>
        {!loading && (
          <span className="admin-page-count">{totalSkus.toLocaleString()} SKU{totalSkus === 1 ? '' : 's'}</span>
        )}
      </header>

      <div className="admin-toolbar">
        <div className="admin-toolbar-actions">
          <AdminBackButton inline />
          <span className="admin-toolbar-divider" aria-hidden="true" />
          <Link href="/admin/inventory/adjustments" className="btn primary small admin-toolbar-action">
            <SlidersHorizontal size={14} aria-hidden="true" /> Adjust stock
          </Link>
        </div>

        <nav className="admin-tabs" aria-label="Inventory sections">
          <div className="admin-tabs-track">
            {INVENTORY_TABS.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`admin-tab${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {tab.label}
                  {tab.showPending && (
                    <span className="admin-tab-count" aria-label={`${pendingCount} pending`}>{pendingCount}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="inventory-stock-panel">
        <div className="table-wrap">
          <table className="inventory-stock-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Product</th>
                <th>On hand</th>
                <th>Reserved</th>
                <th>Sellable</th>
                <th>Totals</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="inventory-empty">Loading inventory...</td></tr>
              ) : stockItems.length === 0 ? (
                <tr><td colSpan={6} className="inventory-empty">No inventory records.</td></tr>
              ) : stockItems.map((item) => {
                const statusClass =
                  item.stockStatus === 'OUT_OF_STOCK'
                    ? 'inventory-status inventory-status-pink'
                    : item.stockStatus === 'LOW_STOCK'
                      ? 'inventory-status inventory-status-yellow'
                      : 'inventory-status';
                return (
                  <tr key={item.variantId}>
                    <td className="inventory-sku">{item.sku}</td>
                    <td>
                      <div className="inventory-product-name">{item.variantName || item.productName}</div>
                      {item.variantName && item.productName !== item.variantName && (
                        <div className="inventory-product-sub">{item.productName}</div>
                      )}
                    </td>
                    <td>{item.onHand}</td>
                    <td>{item.reserved}</td>
                    <td>{item.sellable}</td>
                    <td>
                      <span className={statusClass}>
                        {item.stockStatus === 'OUT_OF_STOCK'
                          ? 'PO sold out'
                          : item.stockStatus === 'LOW_STOCK'
                            ? `Low stock (${item.sellable})`
                            : 'Available'}
                      </span>
                      {item.stockStatus === 'LOW_STOCK' && item.sellable <= 3 && (
                        <div className="inventory-status-sub">Near expiry in 14d</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="inventory-footnote">
        Sellable = on hand (QC passed, not expired) - reserved - damaged
      </div>
    </>
  );
}

export default function AdminStockDashboardPage() {
  return (
    <AdminLayout>
      <StockDashboardInner />
    </AdminLayout>
  );
}
