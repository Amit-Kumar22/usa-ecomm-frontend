'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  FileText,
  PackageCheck,
  Package,
  RefreshCw,
  ScanLine,
  Send,
  Truck,
  Warehouse,
} from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import WarehouseStatsCards from '../../../components/admin/warehouse/WarehouseStatsCards';
import { useWarehouseDashboard } from '../../../hooks/use-warehouse';

const steps = [
  { icon: ScanLine, label: 'Pick', text: 'Start picking and scan every unit against the FEFO pick list.' },
  { icon: Package, label: 'Pack', text: 'Save box dimensions and final gross weight.' },
  { icon: ClipboardList, label: 'Prior notice', text: 'Record the FDA confirmation number when required.' },
  { icon: Truck, label: 'Book', text: 'Save the manual courier and air waybill details.' },
  { icon: FileText, label: 'Documents', text: 'Generate the commercial invoice and packing list.' },
  { icon: Send, label: 'Ship', text: 'Hand over to the courier and mark the order shipped.' },
];

function WarehouseDashboardInner() {
  // These two pages belong to the admin panel, and their APIs refuse warehouse staff.
  const { isAdmin } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);
  const { stats, loading, error, limited } = useWarehouseDashboard(refreshKey);

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Warehouse Dashboard</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Live fulfillment workload from the oldest paid orders through dispatch.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/admin/warehouse/goods-receipts" className="btn ghost small">
            <PackageCheck size={14} /> Receive goods
          </Link>
          <Link href="/admin/warehouse/stock" className="btn ghost small">
            <Package size={14} /> Stock
          </Link>
          <Link href="/admin/warehouse/orders" className="btn primary small">
            Open Queue <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <WarehouseStatsCards stats={stats} loading={loading} limited={limited} />
      <p className="warehouse-note">
        Shipment totals count each order&apos;s current open parcel. Pending tracking counts open manual shipments that can accept tracking events.
      </p>

      <div className="warehouse-workflow-links">
        <Link href="/admin/warehouse/purchase-orders"><strong>Purchase Orders</strong><span>Review incoming orders</span></Link>
        <Link href="/admin/warehouse/goods-receipts"><strong>Goods Receipts</strong><span>Receive into QC-pending batches</span></Link>
        {isAdmin && <Link href="/admin/inventory/batches"><strong>Batch Management</strong><span>Inspect QC and manage write-offs</span></Link>}
        <Link href="/admin/warehouse/stock"><strong>Stock Lookup</strong><span>Search by SKU or barcode</span></Link>
        {isAdmin && <Link href="/admin/inventory/adjustments"><strong>Stock Adjustments</strong><span>Submit and review adjustments</span></Link>}
      </div>

      <div className="warehouse-dashboard-grid">
        <section className="panel warehouse-card">
          <div className="panel-head">
            <h3><Warehouse size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Fulfillment Workflow</h3>
            <span className="muted" style={{ fontSize: 12 }}>Backend-enforced order</span>
          </div>
          <div className="warehouse-steps">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div className="warehouse-step" key={step.label}>
                  <span className="warehouse-step-number">{index + 1}</span>
                  <span className="warehouse-step-icon"><Icon size={14} /></span>
                  <div>
                    <strong>{step.label}</strong>
                    <small>{step.text}</small>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel warehouse-card">
          <div className="panel-head">
            <h3><ClipboardList size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Today’s Focus</h3>
          </div>
          <div className="warehouse-focus-list">
            <Link href="/admin/warehouse/orders">
              <span>Pending picking</span>
              <b>{stats.pendingPicking.toLocaleString()}</b>
              <ArrowRight size={14} />
            </Link>
            <Link href="/admin/warehouse/orders">
              <span>Ready to pack</span>
              <b>{stats.readyToPack.toLocaleString()}</b>
              <ArrowRight size={14} />
            </Link>
            <Link href="/admin/warehouse/orders">
              <span>Ready to ship</span>
              <b>{stats.readyToShip.toLocaleString()}</b>
              <ArrowRight size={14} />
            </Link>
            <Link href="/admin/warehouse/orders">
              <span>Prior notice missing</span>
              <b>{stats.priorNoticeRequired.toLocaleString()}</b>
              <ArrowRight size={14} />
            </Link>
            <Link href="/admin/warehouse/orders">
              <span>Documents missing</span>
              <b>{stats.documentsRequired.toLocaleString()}</b>
              <ArrowRight size={14} />
            </Link>
          </div>
          <p className="warehouse-note">
            Counts marked as derived may use a capped queue scan. The queue remains the source of truth for each order.
          </p>
        </section>
      </div>
    </>
  );
}

export default function WarehouseDashboardPage() {
  return (
    <AdminLayout>
      <WarehouseDashboardInner />
    </AdminLayout>
  );
}
