'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Eye, RefreshCw, Search } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { getWarehousePurchaseOrderById, getWarehousePurchaseOrders } from '../../../../services/warehouse.service';
import { useAuth } from '../../../../context/AuthContext';
import PageSummary from '../../../../components/admin/PageSummary';
import { formatDateTime } from '../../../../lib/payments';
import { PURCHASE_ORDER_STATUS_OPTIONS, formatDateOnly, purchaseOrderQuantities, purchaseOrderStatusTone } from '../../../../lib/procurement';
import type { PurchaseOrder, PurchaseOrderSortField, PurchaseOrderStatus, SortDirection } from '../../../../types/procurement.types';

function formatMoney(order: PurchaseOrder): string {
  if (!order.total) return '—';
  return `${order.total.currency ? `${order.total.currency} ` : ''}${order.total.amount ?? order.total.amountMinor ?? '—'}`;
}

function PurchaseOrdersInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState<PurchaseOrderStatus | ''>('');
  const [applied, setApplied] = useState<{ q: string; supplierId: string; status: PurchaseOrderStatus | '' }>({ q: '', supplierId: '', status: '' });
  const [sortField, setSortField] = useState<PurchaseOrderSortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [meta, setMeta] = useState({ totalElements: 0, totalPages: 0 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PurchaseOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    if (!accessToken) {
      setRows([]);
      setLoading(false);
      setError('Please sign in again to view warehouse purchase orders.');
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    getWarehousePurchaseOrders({
      ...applied,
      sort: [`${sortField},${sortDirection}`],
      page,
      size,
    }, accessToken, controller.signal)
      .then((result) => {
        if (!active) return;
        // This page no longer exists: go to the last one.
        if (result.totalPages > 0 && page >= result.totalPages) { setPage(result.totalPages - 1); return; }
        setRows(result.content);
        setMeta({ totalElements: result.totalElements, totalPages: result.totalPages });
        setPage(result.page);
        setSize(result.size);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setRows([]);
        setMeta({ totalElements: 0, totalPages: 0 });
        setError(cause instanceof Error ? cause.message : 'Failed to load purchase orders.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, applied, sortField, sortDirection, page, size, refreshKey]);

  useEffect(() => {
    if (!selectedId || !accessToken) {
      setDetail(null);
      setDetailError('');
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setDetailLoading(true);
    setDetailError('');
    getWarehousePurchaseOrderById(selectedId, accessToken, controller.signal)
      .then((result) => {
        if (!active) return;
        setDetail(result);
        // Keep the row in step with the newer figures, e.g. after a goods receipt.
        setRows((current) => current.map((row) => (row.publicId === result.publicId ? { ...row, ...result } : row)));
      })
      .catch((cause: unknown) => {
        if (active && !controller.signal.aborted) {
          setDetailError(cause instanceof Error ? cause.message : 'Failed to load purchase order details.');
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedId, accessToken]);

  const applyFilters = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    setPage(0);
    setApplied({ q: query.trim(), supplierId: supplierId.trim(), status });
  }, [query, supplierId, status]);

  const toggleSort = (field: PurchaseOrderSortField) => {
    if (sortField === field) setSortDirection((current) => current === 'ASC' ? 'DESC' : 'ASC');
    else {
      setSortField(field);
      setSortDirection('DESC');
    }
    setPage(0);
  };

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Purchase Orders</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Warehouse purchase orders and received quantities.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn ghost small" href="/admin/warehouse">Dashboard</Link>
          <button type="button" className="btn ghost small" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="auth-error" role="alert" style={{ marginBottom: 14 }}><AlertCircle size={16} /> {error}</div>}

      <section className="panel">
        <div className="panel-head">
          <h3>Purchase Orders</h3>
          <span className="muted">{loading && !meta.totalElements ? 'Loading…' : error ? '' : `${meta.totalElements} total`}</span>
        </div>
        <form onSubmit={applyFilters} className="warehouse-filters">
          <label className="warehouse-filter-search">
            <span>PO number</span>
            <div><Search size={14} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PO number" /></div>
          </label>
          <label className="warehouse-filter-field">
            <span>Supplier ID</span>
            <input value={supplierId} onChange={(event) => setSupplierId(event.target.value)} placeholder="Supplier ID" />
          </label>
          <label className="warehouse-filter-field">
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value as PurchaseOrderStatus | '')}>
              <option value="">All statuses</option>
              {PURCHASE_ORDER_STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <div className="warehouse-filter-actions">
            <button type="submit" className="btn primary small" disabled={loading}><Search size={14} /> Search</button>
            <button type="button" className="btn ghost small" disabled={loading} onClick={() => {
              setQuery('');
              setSupplierId('');
              setStatus('');
              setApplied({ q: '', supplierId: '', status: '' });
              setPage(0);
            }}>Clear</button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>
              <th><button type="button" className="table-sort-button" onClick={() => toggleSort('poNumber')}>PO Number</button></th>
              <th>Supplier</th><th>Supplier ID</th><th>Warehouse</th>
              <th><button type="button" className="table-sort-button" onClick={() => toggleSort('expectedDate')}>Expected</button></th>
              <th><button type="button" className="table-sort-button" onClick={() => toggleSort('createdAt')}>Created</button></th>
              <th>Sent</th><th>Total</th>
              <th><button type="button" className="table-sort-button" onClick={() => toggleSort('status')}>Status</button></th>
              <th>Items</th><th>Ordered</th><th>Received</th><th>Remaining</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading purchase orders…</td></tr>
                : error && rows.length === 0 ? <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 32 }}>Purchase orders could not be loaded.</td></tr>
                : rows.length === 0 ? <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 32 }}>No purchase orders found.</td></tr>
                  : rows.map((order) => {
                    const qty = purchaseOrderQuantities(order);
                    return (
                    <tr key={order.publicId}>
                      <td style={{ fontFamily: 'monospace' }}>{order.poNumber || '—'}</td>
                      <td>{order.supplierName || order.supplier?.name || '—'}</td>
                      <td style={{ fontFamily: 'monospace' }}>{order.supplierId || '—'}</td>
                      <td>{order.warehouseCode || '—'}</td>
                      <td>{formatDateOnly(order.expectedDate)}</td>
                      <td>{formatDateTime(order.createdAt)}</td>
                      <td>{formatDateTime(order.sentAt)}</td>
                      <td>{formatMoney(order)}</td>
                      <td><span className={`badge ${purchaseOrderStatusTone(order.status)}`}>{order.status}</span></td>
                      <td>{order.items?.length ?? '—'}</td>
                      <td>{qty?.ordered ?? '—'}</td>
                      <td>{qty?.received ?? '—'}</td>
                      <td>{qty?.remaining ?? '—'}</td>
                      <td><button type="button" className="icon-btn" onClick={() => setSelectedId(order.publicId)}><Eye size={14} /> Details</button></td>
                    </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        <div className="warehouse-pagination">
          <span><PageSummary loading={loading} total={meta.totalElements} error={error}>Page {page + 1} of {meta.totalPages} · {meta.totalElements} total</PageSummary></span>
          <div>
            <select aria-label="Rows per page" value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }}>
              {[10, 20, 50].map((value) => <option key={value} value={value}>{value} / page</option>)}
            </select>
            <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</button>
            <button type="button" className="btn ghost small" disabled={page + 1 >= meta.totalPages || loading} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </div>
      </section>

      {selectedId && (
        <div className="modal-backdrop" onClick={() => setSelectedId(null)}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="warehouse-po-detail-title" onClick={(event) => event.stopPropagation()} style={{ maxWidth: 900, maxHeight: '90vh', overflow: 'auto' }}>
            <h3 id="warehouse-po-detail-title">Purchase Order Details</h3>
            {detailLoading ? <p className="muted">Loading details…</p>
              : detailError ? <div className="auth-error" role="alert">{detailError}</div>
                : detail && <>
                  <div className="modal-grid">
                    {Object.entries({
                      'PO Number': detail.poNumber,
                      'Supplier': detail.supplierName || detail.supplier?.name,
                      'Supplier ID': detail.supplierId,
                      'Warehouse Code': detail.warehouseCode,
                      'Status': detail.status,
                      'Expected Date': formatDateOnly(detail.expectedDate),
                      'Created Date': formatDateTime(detail.createdAt),
                      'Updated Date': formatDateTime(detail.updatedAt),
                      'Sent Date': formatDateTime(detail.sentAt),
                      'Cancellation Reason': detail.cancelReason,
                      'Cancellation Date': formatDateTime(detail.cancelledAt),
                      'Total Amount': formatMoney(detail),
                      'Notes': detail.notes,
                    }).map(([label, value]) => <div className="field" key={label}><span style={{ fontSize: 12, color: 'var(--muted)' }}>{label}</span><div>{value || '—'}</div></div>)}
                  </div>
                  <h4>Purchase Order Items</h4>
                  <div className="table-wrap"><table className="data-table">
                    <thead><tr><th>Product</th><th>SKU</th><th>Variant</th><th>Ordered</th><th>Received</th><th>Remaining</th><th>Unit Cost</th><th>Line Total</th></tr></thead>
                    <tbody>{detail.items?.length ? detail.items.map((item) => <tr key={item.publicId || `${item.sku}-${item.variantId}`}>
                      <td>{item.productName || '—'}</td><td>{item.sku || '—'}</td><td>{item.variantName || '—'}</td>
                      <td>{item.qtyOrdered ?? '—'}</td><td>{item.qtyReceived ?? '—'}</td><td>{item.qtyRemaining ?? '—'}</td>
                      <td>{item.unitCost ? `${item.unitCost.currency} ${item.unitCost.amount}` : '—'}</td>
                      <td>{item.lineTotal ? `${item.lineTotal.currency} ${item.lineTotal.amount}` : '—'}</td>
                    </tr>) : <tr><td colSpan={8} className="muted">No items returned.</td></tr>}</tbody>
                  </table></div>
                  <h4>Purchase Order Receipts</h4>
                  <div className="table-wrap"><table className="data-table">
                    <thead><tr><th>GRN Number</th><th>Receipt ID</th><th>Received Date</th></tr></thead>
                    <tbody>{detail.receipts?.length ? detail.receipts.map((receipt) => <tr key={receipt.publicId || receipt.grnNumber}>
                      <td>{receipt.grnNumber || '—'}</td><td>{receipt.publicId || '—'}</td><td>{formatDateTime(receipt.receivedAt)}</td>
                    </tr>) : <tr><td colSpan={3} className="muted">No receipts recorded.</td></tr>}</tbody>
                  </table></div>
                </>}
            <div className="modal-actions"><button data-modal-close type="button" className="btn ghost" onClick={() => setSelectedId(null)}>Close</button></div>
          </section>
        </div>
      )}
    </>
  );
}

export default function WarehousePurchaseOrdersPage() {
  return <AdminLayout><PurchaseOrdersInner /></AdminLayout>;
}
