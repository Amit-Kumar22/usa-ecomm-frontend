'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminBackButton from '../../../components/admin/AdminBackButton';
import { useAuth } from '../../../context/AuthContext';
import { useAdminOrders } from '../../../hooks/use-admin-orders';
import { adminOrdersService } from '../../../services/admin/admin-orders.service';
import OrdersFilters from '../../../components/orders/OrdersFilters';
import OrdersTable from '../../../components/orders/OrdersTable';
import {
  buildOrderQueryRecord,
  downloadBlob,
  errorMessage,
  errorStatus,
  getOrderPermissions,
  orderCsvFilename,
} from '../../../lib/admin-orders';

// Same status values as before; only the labels' presentation changed.
const STATUS_TABS = [
  { label: 'All', value: '' },
  { label: 'Awaiting Payment', value: 'PENDING_PAYMENT' },
  { label: 'To Ship', value: 'PAID' },
  { label: 'Hold', value: 'ON_HOLD' },
  { label: 'Shipped', value: 'SHIPPED' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Cancelled', value: 'CANCELLED' },
] as const;

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

/** Export errors: the backend's own text (field errors included), with clearer wording for limits and access. */
function exportErrorMessage(cause: unknown): string {
  const status = errorStatus(cause);
  const message = errorMessage(cause, 'Failed to export orders.');
  if (status === 403) return 'You do not have permission to export orders.';
  if ((status === 400 || status === 422) && /10[,.\s]?000|too many|limit/i.test(message)) {
    return `More than 10,000 orders match these filters. Narrow the filters (for example a shorter date range) and export again. (${message})`;
  }
  return status === 400 ? `Export failed: ${message}` : message;
}

function OrdersInner() {
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const permissions = useMemo(() => getOrderPermissions(user?.role), [user?.role]);
  const list = useAdminOrders(20);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [exporting, setExporting] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const refreshEverything = useCallback(() => {
    list.refresh();
  }, [list]);

  const handleExport = useCallback(async () => {
    if (!permissions.canExport || exporting) return;
    if (!accessToken) {
      showToast('error', 'Please sign in again to export orders.');
      return;
    }
    setExporting(true);
    try {
      const query = buildOrderQueryRecord(list.applied);
      const blob = await adminOrdersService.exportOrders(query, accessToken);
      downloadBlob(blob, orderCsvFilename());
      showToast('success', 'Orders exported as CSV.');
    } catch (cause) {
      showToast('error', exportErrorMessage(cause));
    } finally {
      setExporting(false);
    }
  }, [permissions.canExport, exporting, accessToken, list.applied, showToast]);

  return (
    <>
      <header className="admin-page-head">
        <h1 className="page-title">Orders</h1>
        {(list.meta.totalElements > 0 || !list.loading) && (
          <span className="admin-page-count">{list.meta.totalElements.toLocaleString()} total</span>
        )}
      </header>

      <div className="admin-toolbar">
        <div className="admin-toolbar-actions">
          <AdminBackButton inline />
          <span className="admin-toolbar-divider" aria-hidden="true" />
          <button type="button" className="btn ghost small admin-toolbar-action" onClick={refreshEverything} disabled={list.loading}>
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
          {permissions.canExport && (
            <button type="button" className="btn ghost small admin-toolbar-action" onClick={handleExport} disabled={exporting || list.loading}>
              {exporting ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          )}
        </div>

        <nav className="admin-tabs" aria-label="Filter orders by status">
          <div className="admin-tabs-track">
            {STATUS_TABS.map((item) => {
              const active = list.applied.status === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  className={`admin-tab${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => list.setStatus(item.value)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {list.error && (
        <div className="auth-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
          <AlertCircle size={16} /> {list.error}
        </div>
      )}

      <div className="panel orders-page-panel">
        <OrdersFilters
          values={list.draft}
          onChange={list.setDraft}
          onApply={list.applyFilters}
          onClear={list.clearFilters}
          loading={list.loading}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSortChange={list.setSort}
          flaggedOnly={list.applied.flagged === 'true'}
          onFlaggedOnlyChange={list.setFlaggedOnly}
        />

        <OrdersTable
          orders={list.orders}
          loading={list.loading}
          meta={list.meta}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSort={list.toggleSort}
          onPageChange={list.setPage}
          onSizeChange={list.setSize}
          onView={(order) => router.push(`/admin/orders/${encodeURIComponent(order.publicId)}`)}
          canView={permissions.canView}
        />
      </div>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function AdminOrdersPage() {
  return (
    <AdminLayout>
      <OrdersInner />
    </AdminLayout>
  );
}
