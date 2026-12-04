'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { useAdminPurchaseOrders } from '../../../../hooks/use-admin-purchase-orders';
import { useSupplierOptions } from '../../../../hooks/use-admin-suppliers';
import PurchaseOrderFilters from '../../../../components/admin/procurement/PurchaseOrderFilters';
import PurchaseOrderTable from '../../../../components/admin/procurement/PurchaseOrderTable';
import PurchaseOrderDetailsDrawer from '../../../../components/admin/procurement/PurchaseOrderDetailsDrawer';
import PurchaseOrderForm from '../../../../components/admin/procurement/PurchaseOrderForm';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function PurchaseOrdersInner() {
  const { accessToken } = useAuth();
  const list = useAdminPurchaseOrders(20);
  const { options: suppliers, loading: suppliersLoading } = useSupplierOptions();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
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

  const handleChanged = useCallback(
    (message: string, ok: boolean) => {
      showToast(ok ? 'success' : 'error', message);
      if (ok) list.refresh();
    },
    [list, showToast],
  );

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Purchase Orders</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Search and review purchase orders across suppliers, warehouses and receipt status.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn ghost small" onClick={() => list.refresh()} disabled={list.loading}>
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> Create Purchase Order
          </button>
        </div>
      </div>

      {list.error && (
        <div className="auth-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
          <AlertCircle size={16} /> {list.error}
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Purchase Orders</h3>
          <span className="muted" style={{ fontSize: 13 }}>{list.meta.totalElements} total</span>
        </div>

        <PurchaseOrderFilters
          values={list.draft}
          onChange={list.setDraft}
          onApply={list.applyFilters}
          onClear={list.clearFilters}
          loading={list.loading}
          suppliers={suppliers}
          suppliersLoading={suppliersLoading}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSortFieldChange={list.setSortField}
          onSortDirectionChange={list.setSortDirection}
        />

        <PurchaseOrderTable
          orders={list.orders}
          loading={list.loading}
          meta={list.meta}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSort={list.toggleSort}
          onPageChange={list.setPage}
          onSizeChange={list.setSize}
          onView={(order) => setSelectedId(order.publicId)}
        />
      </div>

      <PurchaseOrderDetailsDrawer
        orderId={selectedId}
        token={accessToken}
        onClose={() => setSelectedId(null)}
        onChanged={handleChanged}
      />

      <PurchaseOrderForm
        open={createOpen}
        token={accessToken}
        suppliers={suppliers}
        suppliersLoading={suppliersLoading}
        onClose={() => setCreateOpen(false)}
        onSaved={(message) => {
          setCreateOpen(false);
          showToast('success', message);
          list.refresh();
        }}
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

export default function AdminPurchaseOrdersPage() {
  return (
    <AdminLayout>
      <PurchaseOrdersInner />
    </AdminLayout>
  );
}
