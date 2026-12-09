'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { useAdminOrders } from '../../../hooks/use-admin-orders';
import { adminOrdersService } from '../../../services/admin/admin-orders.service';
import OrdersFilters from '../../../components/orders/OrdersFilters';
import OrdersTable from '../../../components/orders/OrdersTable';
import OrderDetails from '../../../components/orders/OrderDetails';
import {
  buildOrderQueryRecord,
  downloadBlob,
  errorMessage,
  getOrderPermissions,
  orderCsvFilename,
} from '../../../lib/admin-orders';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function OrdersInner() {
  const { accessToken, user } = useAuth();
  const permissions = useMemo(() => getOrderPermissions(user?.role), [user?.role]);
  const list = useAdminOrders(20);

  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const handleOrderChanged = useCallback(
    (message: string, ok: boolean) => {
      showToast(ok ? 'success' : 'error', message);
      if (ok) {
        list.refresh();
      }
    },
    [list, showToast],
  );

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
      showToast('error', errorMessage(cause, 'Failed to export orders.'));
    } finally {
      setExporting(false);
    }
  }, [permissions.canExport, exporting, accessToken, list.applied, showToast]);

  return (
    <>
      <div className="orders-page-head">
        <h1 className="page-title">Orders</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn ghost small" onClick={refreshEverything} disabled={list.loading}>
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
          {permissions.canExport && (
            <button type="button" className="btn ghost small" onClick={handleExport} disabled={exporting || list.loading}>
              {exporting ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          )}
        </div>
      </div>

      <nav className="orders-status-tabs" aria-label="Order status">
        {[
          { label: 'All', value: '' },
          { label: 'Awaiting payment', value: 'PENDING_PAYMENT' },
          { label: 'To ship', value: 'PAID' },
          { label: 'On hold', value: 'ON_HOLD' },
          { label: 'Shipped', value: 'SHIPPED' },
          { label: 'Delivered', value: 'DELIVERED' },
          { label: 'Cancelled', value: 'CANCELLED' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            className={`orders-status-tab ${list.applied.status === item.value ? 'active' : ''}`}
            onClick={() => list.setStatus(item.value)}
          >
            {item.label}
          </button>
        ))}
      </nav>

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
          onSortFieldChange={list.setSortField}
          onSortDirectionChange={list.setSortDirection}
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
          onView={(order) => setSelectedId(order.publicId)}
          canView={permissions.canView}
        />
      </div>

      <OrderDetails
        orderId={selectedId}
        token={accessToken}
        permissions={permissions}
        onClose={() => setSelectedId(null)}
        onChanged={handleOrderChanged}
      />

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
    <AdminLayout allowStaff>
      <OrdersInner />
    </AdminLayout>
  );
}
