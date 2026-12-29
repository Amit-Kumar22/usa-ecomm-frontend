'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, RefreshCw, ShoppingCart } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { useAdminSuppliers, useSupplierOptions } from '../../../hooks/use-admin-suppliers';
import { useAdminPurchaseOrders } from '../../../hooks/use-admin-purchase-orders';
import { formatDateTime } from '../../../lib/payments';
import { formatDateOnly, purchaseOrderQuantities } from '../../../lib/procurement';
import { adminSupplierService } from '../../../services/admin/admin-supplier.service';
import PageSummary from '../../../components/admin/PageSummary';
import SupplierForm from '../../../components/admin/procurement/SupplierForm';
import DeleteSupplierDialog from '../../../components/admin/procurement/DeleteSupplierDialog';
import PurchaseOrderForm from '../../../components/admin/procurement/PurchaseOrderForm';
import PurchaseOrderDetailsDrawer from '../../../components/admin/procurement/PurchaseOrderDetailsDrawer';
import type { Supplier } from '../../../types/procurement.types';

function maskBankDetails(supplier: Supplier) {
  const bank = supplier.bankDetails;
  if (!bank) return 'No bank details';
  const account = bank.accountNumber ? `Account: ${bank.accountNumber}` : null;
  const bankName = bank.bankName ? `Bank: ${bank.bankName}` : null;
  return [account, bankName].filter(Boolean).join(' | ') || 'Bank details available';
}

function ProcurementInner() {
  const { accessToken, isSuperAdmin } = useAuth();
  const searchParams = useSearchParams();
  const suppliers = useAdminSuppliers(100);
  const purchaseOrders = useAdminPurchaseOrders(100);
  const { options: supplierOptions, loading: supplierOptionsLoading } = useSupplierOptions();
  const [tab, setTab] = useState<'suppliers' | 'orders'>(
    searchParams.get('tab') === 'orders' ? 'orders' : 'suppliers',
  );
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [supplierFormMode, setSupplierFormMode] = useState<'create' | 'edit'>('create');
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [poFormOpen, setPoFormOpen] = useState(false);
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const openSupplierCreate = useCallback(() => {
    setSupplierFormMode('create');
    setSupplierId(null);
    setSupplierFormOpen(true);
  }, []);

  const openSupplierEdit = useCallback((supplier: Supplier) => {
    setSupplierFormMode('edit');
    setSupplierId(supplier.publicId);
    setSupplierFormOpen(true);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminSupplierService.remove(deleteTarget.publicId, accessToken);
      setDeleteTarget(null);
      setToast(`Supplier "${deleteTarget.name}" removed.`);
      suppliers.refresh();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Failed to remove supplier.');
    } finally {
      setDeleting(false);
    }
  }, [accessToken, deleteTarget, deleting, suppliers]);

  return (
    <>
      <div className="procurement-page-head">
        <h1 className="page-title">Suppliers &amp; purchase orders</h1>
      </div>

      <div className="admin-toolbar procurement-toolbar">
        <div className="admin-toolbar-actions">
          <button
            type="button"
            className="btn ghost small admin-toolbar-action procurement-supplier-btn"
            onClick={openSupplierCreate}
          >
            <Plus size={14} aria-hidden="true" /> New supplier
          </button>
        </div>
        <div className="admin-toolbar-actions procurement-toolbar-end">
          <button
            type="button"
            className="btn primary admin-toolbar-action procurement-po-btn"
            onClick={() => setPoFormOpen(true)}
          >
            <ShoppingCart size={15} aria-hidden="true" /> New purchase order
          </button>
        </div>
      </div>

      <nav className="procurement-tabs" aria-label="Procurement sections">
        <button
          type="button"
          className={`procurement-tab ${tab === 'suppliers' ? 'active' : ''}`}
          onClick={() => setTab('suppliers')}
        >
          Suppliers <span>{suppliers.meta.totalElements}</span>
        </button>
        <button
          type="button"
          className={`procurement-tab ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          Purchase orders <span>{purchaseOrders.meta.totalElements}</span>
        </button>
      </nav>

      {toast && <div className="auth-success procurement-toast">{toast}</div>}

      {tab === 'suppliers' ? (
        <div className="supplier-card-grid">
          {suppliers.loading ? (
            <div className="supplier-card-grid-empty">Loading suppliers...</div>
          ) : suppliers.suppliers.length === 0 ? (
            <div className="supplier-card-grid-empty">No suppliers found.</div>
          ) : suppliers.suppliers.map((supplier) => (
            <article className="supplier-card" key={supplier.publicId}>
              <div className="supplier-card-title">
                <div>
                  <h2>{supplier.name}</h2>
                  {supplier.code && <div className="supplier-card-code">SLIP-{supplier.code}</div>}
                </div>
                {supplier.rating != null && (
                  <span className="supplier-rating">★ {supplier.rating.toFixed(1)}</span>
                )}
              </div>
              {supplier.gstin && <div>GSTIN: {supplier.gstin}</div>}
              {supplier.fssaiLicenseNo && <div>FSSAI: {supplier.fssaiLicenseNo}</div>}
              {isSuperAdmin && supplier.bankDetails?.accountNumber && (
                <div>Bank: {supplier.bankDetails.accountNumber}</div>
              )}
              {isSuperAdmin && !supplier.gstin && !supplier.fssaiLicenseNo && (
                <div className="supplier-card-muted">{maskBankDetails(supplier)}</div>
              )}
              <div className="supplier-card-actions">
                <button type="button" onClick={() => openSupplierEdit(supplier)}>Edit</button>
                <button type="button" onClick={() => { setSupplierId(supplier.publicId); setPoFormOpen(true); }}>New PO</button>
                <button type="button" className="danger" onClick={() => { setDeleteError(''); setDeleteTarget(supplier); }}>Remove</button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="procurement-po-panel">
          <div className="table-wrap">
            <table className="data-table procurement-po-table">
              <thead>
                <tr>
                  <th>PO</th>
                  <th>Supplier</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Expected</th>
                  <th>Warehouse</th>
                  <th>Ordered</th>
                  <th>Received</th>
                  <th>Total</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.loading ? (
                  <tr><td colSpan={10} className="muted" style={{ textAlign: 'center', padding: 32 }}>Loading purchase orders...</td></tr>
                ) : purchaseOrders.error ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32 }}><span className="auth-error" role="alert">{purchaseOrders.error}</span></td></tr>
                ) : purchaseOrders.orders.length === 0 ? (
                  <tr><td colSpan={10} className="muted" style={{ textAlign: 'center', padding: 32 }}>No purchase orders found.</td></tr>
                ) : purchaseOrders.orders.map((order) => {
                  const qty = purchaseOrderQuantities(order);
                  return (
                  <tr key={order.publicId}>
                    <td className="mono">{order.poNumber}</td>
                    <td>{order.supplierName || order.supplier?.name || '—'}</td>
                    <td><span className="badge saffron">{order.status}</span></td>
                    <td>{formatDateTime(order.createdAt)}</td>
                    <td>{formatDateOnly(order.expectedDate)}</td>
                    <td>{order.warehouseCode || '—'}</td>
                    <td>{qty?.ordered ?? '—'}</td>
                    <td>{qty?.received ?? '—'}</td>
                    <td>{order.total?.amount ? `$${Number(order.total.amount).toFixed(2)}` : '—'}</td>
                    <td className="text-right">
                      <button type="button" className="icon-btn" onClick={() => setSelectedPoId(order.publicId)}>View</button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="payment-pagination">
            <div>
              <PageSummary loading={purchaseOrders.loading} total={purchaseOrders.meta.totalElements} error={purchaseOrders.error}>
                Showing page <b>{purchaseOrders.meta.page + 1}</b> of <b>{purchaseOrders.meta.totalPages}</b> ({purchaseOrders.meta.totalElements} total)
              </PageSummary>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" className="btn ghost small" disabled={purchaseOrders.meta.page <= 0 || purchaseOrders.loading} onClick={() => purchaseOrders.setPage(purchaseOrders.meta.page - 1)}>Prev</button>
              <button type="button" className="btn ghost small" disabled={purchaseOrders.meta.page + 1 >= purchaseOrders.meta.totalPages || purchaseOrders.loading} onClick={() => purchaseOrders.setPage(purchaseOrders.meta.page + 1)}>Next</button>
            </div>
          </div>
          <button type="button" className="procurement-refresh" onClick={() => purchaseOrders.refresh()} disabled={purchaseOrders.loading}>
            <RefreshCw size={13} className={purchaseOrders.loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      )}

      <SupplierForm
        open={supplierFormOpen}
        mode={supplierFormMode}
        supplierId={supplierId}
        token={accessToken}
        onClose={() => setSupplierFormOpen(false)}
        onSaved={(message) => {
          setSupplierFormOpen(false);
          setToast(message);
          suppliers.refresh();
        }}
      />

      <DeleteSupplierDialog
        supplier={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <PurchaseOrderForm
        open={poFormOpen}
        token={accessToken}
        suppliers={supplierOptions}
        suppliersLoading={supplierOptionsLoading}
        onClose={() => setPoFormOpen(false)}
        onSaved={(message) => {
          setPoFormOpen(false);
          setToast(message);
          purchaseOrders.refresh();
        }}
      />

      <PurchaseOrderDetailsDrawer
        orderId={selectedPoId}
        token={accessToken}
        onClose={() => setSelectedPoId(null)}
        onChanged={(message) => {
          setToast(message);
          purchaseOrders.refresh();
        }}
      />
    </>
  );
}

export default function AdminProcurementPage() {
  return (
    <AdminLayout>
      <ProcurementInner />
    </AdminLayout>
  );
}
