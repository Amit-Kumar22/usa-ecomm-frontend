'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { useAdminSuppliers } from '../../../../hooks/use-admin-suppliers';
import { adminSupplierService } from '../../../../services/admin/admin-supplier.service';
import { apiErrorMessage } from '../../../../lib/procurement';
import SupplierFilters from '../../../../components/admin/procurement/SupplierFilters';
import SupplierTable from '../../../../components/admin/procurement/SupplierTable';
import SupplierForm from '../../../../components/admin/procurement/SupplierForm';
import SupplierDetailsDrawer from '../../../../components/admin/procurement/SupplierDetailsDrawer';
import DeleteSupplierDialog from '../../../../components/admin/procurement/DeleteSupplierDialog';
import type { Supplier } from '../../../../types/procurement.types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function SuppliersInner() {
  const { accessToken } = useAuth();
  const list = useAdminSuppliers(20);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [formSupplierId, setFormSupplierId] = useState<string | null>(null);

  const [detailsId, setDetailsId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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

  const openCreate = useCallback(() => {
    setFormMode('create');
    setFormSupplierId(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((supplier: Supplier) => {
    setFormMode('edit');
    setFormSupplierId(supplier.publicId);
    setFormOpen(true);
  }, []);

  const handleSaved = useCallback(
    (message: string) => {
      setFormOpen(false);
      showToast('success', message);
      list.refresh();
    },
    [list, showToast],
  );

  const requestDelete = useCallback((supplier: Supplier) => {
    setDeleteError('');
    setDeleteTarget(supplier);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminSupplierService.remove(deleteTarget.publicId, accessToken);
      const name = deleteTarget.name;
      setDeleteTarget(null);
      showToast('success', `Supplier "${name}" deleted.`);
      if (list.suppliers.length === 1 && list.page > 0) {
        list.setPage(list.page - 1);
      } else {
        list.refresh();
      }
    } catch (cause) {
      setDeleteError(apiErrorMessage(cause, 'Failed to delete supplier.'));
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, deleting, accessToken, showToast, list]);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Suppliers</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Manage supplier records, contact details, compliance information and bank details.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => list.refresh()}
            disabled={list.loading}
          >
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary" onClick={openCreate}>
            <Plus size={16} /> Add Supplier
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
          <h3>Supplier Directory</h3>
          <span className="muted" style={{ fontSize: 13 }}>{list.meta.totalElements} total</span>
        </div>

        <SupplierFilters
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

        <SupplierTable
          suppliers={list.suppliers}
          loading={list.loading}
          meta={list.meta}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSort={list.toggleSort}
          onPageChange={list.setPage}
          onSizeChange={list.setSize}
          onView={(supplier) => setDetailsId(supplier.publicId)}
          onEdit={openEdit}
          onDelete={requestDelete}
        />
      </div>

      <SupplierForm
        open={formOpen}
        mode={formMode}
        supplierId={formSupplierId}
        token={accessToken}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <SupplierDetailsDrawer
        supplierId={detailsId}
        onClose={() => setDetailsId(null)}
        onEdit={(supplier) => {
          setDetailsId(null);
          openEdit(supplier);
        }}
      />

      <DeleteSupplierDialog
        supplier={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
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

export default function AdminSuppliersPage() {
  return (
    <AdminLayout>
      <SuppliersInner />
    </AdminLayout>
  );
}
