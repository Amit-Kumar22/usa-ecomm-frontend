'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { stockService } from '../../../services/inventory/stock.service';
import { nearExpiryService } from '../../../services/inventory/near-expiry.service';
import { adjustmentService } from '../../../services/inventory/adjustment.service';
import { movementService } from '../../../services/inventory/movement.service';
import type { InventoryStockItem, InventoryBatch, InventoryAdjustment, InventoryMovement } from '../../../types/inventory.types';

function StockDashboardInner() {
  const { accessToken } = useAuth();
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
      <div style={{ marginBottom: 18 }}>
        <h1 className="page-title">Stock Dashboard</h1>
        <p className="page-sub" style={{ marginBottom: 0 }}>Inventory overview and quick actions.</p>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="kpi-grid">
        {kpis.map((k) => (
          <div className="kpi-card" key={k.label}>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value">{loading ? '…' : k.value}</div>
          </div>
        ))}
      </div>

      <div className="inventory-split">
        <div className="panel">
          <div className="panel-head"><h3>Low Stock Items</h3><Link href="/admin/inventory/stock" className="btn ghost small">View all</Link></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Product</th><th>SKU</th><th>Sellable</th><th>Status</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={4} className="muted">Loading...</td></tr> :
                  lowStockItems.length === 0 ? <tr><td colSpan={4} className="muted">No low stock items.</td></tr> :
                  lowStockItems.map((i) => (
                    <tr key={i.variantId}>
                      <td style={{ fontWeight: 600 }}>{i.productName}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{i.sku}</td>
                      <td>{i.sellable}</td>
                      <td><span className={`badge ${i.stockStatus === 'OUT_OF_STOCK' ? 'red' : 'saffron'}`}>{i.stockStatus}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Near-Expiry Batches</h3><Link href="/admin/inventory/near-expiry" className="btn ghost small">View all</Link></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Product</th><th>Batch</th><th>Expiry</th><th>Days</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={4} className="muted">Loading...</td></tr> :
                  nearExpiry.length === 0 ? <tr><td colSpan={4} className="muted">No near-expiry batches.</td></tr> :
                  nearExpiry.slice(0, 8).map((b) => (
                    <tr key={b.publicId}>
                      <td style={{ fontWeight: 600 }}>{b.productName || '—'}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.batchNo}</td>
                      <td>{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : '—'}</td>
                      <td><span className={`badge ${ (b.daysToExpiry ?? 99) <= 7 ? 'red' : 'saffron'}`}>{b.daysToExpiry ?? '—'}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="inventory-split">
        <div className="panel">
          <div className="panel-head"><h3>Pending Approvals</h3><Link href="/admin/inventory/adjustments" className="btn ghost small">View all</Link></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>SKU</th><th>Delta</th><th>Requester</th><th>Status</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={4} className="muted">Loading...</td></tr> :
                  pendingApprovals.length === 0 ? <tr><td colSpan={4} className="muted">No pending approvals.</td></tr> :
                  pendingApprovals.map((a) => (
                    <tr key={a.publicId}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{a.sku || '—'}</td>
                      <td>{a.quantityDelta ?? '—'}</td>
                      <td>{a.requestedBy || '—'}</td>
                      <td><span className="badge saffron">{a.status}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3>Recent Inventory Activity</h3><Link href="/admin/inventory/movements" className="btn ghost small">View all</Link></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Time</th><th>Type</th><th>SKU</th><th>Qty</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={4} className="muted">Loading...</td></tr> :
                  recentMovements.length === 0 ? <tr><td colSpan={4} className="muted">No recent activity.</td></tr> :
                  recentMovements.map((m) => (
                    <tr key={m.publicId}>
                      <td style={{ fontSize: 12 }}>{m.occurredAt ? new Date(m.occurredAt).toLocaleString() : '—'}</td>
                      <td><span className="badge">{m.type}</span></td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{m.sku || '—'}</td>
                      <td>{m.quantity ?? '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Quick Navigation</h3></div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {quickLinks.map((l) => (
            <Link key={l.href} href={l.href} className="btn ghost small">{l.label}</Link>
          ))}
        </div>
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
