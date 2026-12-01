'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { batchService } from '../../../../services/inventory/batch.service';
import type { InventoryBatch } from '../../../../types/inventory.types';

const QC_STATUSES = ['PENDING', 'PASSED', 'FAILED'];
const BATCH_STATUSES = ['ACTIVE', 'EXPIRED'];

function BatchesInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [sku, setSku] = useState('');
  const [debouncedSku, setDebouncedSku] = useState('');
  const [qcStatus, setQcStatus] = useState('');
  const [status, setStatus] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [expiringBefore, setExpiringBefore] = useState('');
  const [sort, setSort] = useState('expiryDate,ASC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [viewTarget, setViewTarget] = useState<InventoryBatch | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSku(sku);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [sku]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await batchService.list(
        {
          sku: debouncedSku,
          qcStatus,
          status,
          warehouse,
          expiringBefore: expiringBefore || undefined,
          page,
          size,
          sort,
        },
        accessToken,
      );
      setRows(res?.content ?? []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedSku, qcStatus, status, warehouse, expiringBefore, page, size, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const isNearExpiry = (b: InventoryBatch) => {
    if (b.daysToExpiry !== undefined && b.daysToExpiry !== null) {
      return b.daysToExpiry <= 30;
    }
    if (b.expiryDate) {
      const days = Math.ceil((new Date(b.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return days <= 30;
    }
    return false;
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Batches</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Inventory batches, QC status, and expiry tracking.</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Batches ({totalElements})</h3>
          <div className="panel-actions" style={{ gap: 8 }}>
            <input
              placeholder="Filter by SKU..."
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              style={{ minWidth: 150 }}
            />
            <select value={qcStatus} onChange={(e) => { setQcStatus(e.target.value); setPage(0); }}>
              <option value="">All QC</option>
              {QC_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
              <option value="">All Status</option>
              {BATCH_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input
              placeholder="Warehouse code"
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
              style={{ minWidth: 130 }}
            />
            <input
              type="date"
              value={expiringBefore}
              onChange={(e) => { setExpiringBefore(e.target.value); setPage(0); }}
              title="Expiring before"
            />
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }}>
              <option value="expiryDate,ASC">Expiry (Soonest)</option>
              <option value="expiryDate,DESC">Expiry (Latest)</option>
              <option value="createdAt,DESC">Created (Newest)</option>
              <option value="createdAt,ASC">Created (Oldest)</option>
              <option value="batchNo,ASC">Batch No (A-Z)</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Batch No</th>
                <th>Product</th>
                <th>SKU</th>
                <th>Warehouse</th>
                <th>Received</th>
                <th>Available</th>
                <th>Reserved</th>
                <th>Free</th>
                <th>Damaged</th>
                <th>Expiry</th>
                <th>Days</th>
                <th>QC</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading batches...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 32 }}>No batches found.</td></tr>
              ) : (
                rows.map((b) => (
                  <tr key={b.publicId} style={isNearExpiry(b) ? { background: '#fff7ed' } : undefined}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.batchNo}</td>
                    <td style={{ fontWeight: 600 }}>{b.productName || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.sku || '—'}</td>
                    <td>{b.warehouseCode || '—'}</td>
                    <td>{b.qtyReceived ?? 0}</td>
                    <td>{b.qtyAvailable ?? 0}</td>
                    <td>{b.qtyReserved ?? 0}</td>
                    <td>{b.qtyFree ?? 0}</td>
                    <td>{b.qtyDamaged ?? 0}</td>
                    <td>{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : '—'}</td>
                    <td>{b.daysToExpiry ?? '—'}</td>
                    <td><span className={`badge ${b.qcStatus === 'PASSED' ? 'green' : b.qcStatus === 'FAILED' ? 'red' : 'saffron'}`}>{b.qcStatus || '—'}</span></td>
                    <td><span className={`badge ${b.status === 'EXPIRED' ? 'red' : 'green'}`}>{b.status || '—'}</span></td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="icon-btn" onClick={() => setViewTarget(b)} title="View details">
                          <span style={{ fontSize: 12 }}>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}>
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
            <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => setPage(page - 1)}>Prev</button>
            <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </div>

      {viewTarget && (
        <div className="modal-backdrop" onClick={() => setViewTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <h3>Batch Details</h3>
            <div className="modal-grid">
              {Object.entries({
                'Batch No': viewTarget.batchNo,
                'Product': viewTarget.productName,
                'SKU': viewTarget.sku,
                'Variant': viewTarget.variantName,
                'Warehouse': viewTarget.warehouseCode,
                'Status': viewTarget.status,
                'QC Status': viewTarget.qcStatus,
                'QC Checked At': viewTarget.qcCheckedAt ? new Date(viewTarget.qcCheckedAt).toLocaleString() : undefined,
                'QC Notes': viewTarget.qcNotes,
                'Manufacturing Date': viewTarget.manufacturingDate ? new Date(viewTarget.manufacturingDate).toLocaleDateString() : undefined,
                'Expiry Date': viewTarget.expiryDate ? new Date(viewTarget.expiryDate).toLocaleDateString() : undefined,
                'Days to Expiry': viewTarget.daysToExpiry,
                'Received': viewTarget.qtyReceived,
                'Available': viewTarget.qtyAvailable,
                'Reserved': viewTarget.qtyReserved,
                'Free': viewTarget.qtyFree,
                'Damaged': viewTarget.qtyDamaged,
                'Sellable': viewTarget.sellable,
                'Unit Cost': viewTarget.unitCost,
                'Created At': viewTarget.createdAt ? new Date(viewTarget.createdAt).toLocaleString() : undefined,
              }).map(([k, v]) => (
                <div key={k} className="field">
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{k}</span>
                  <div style={{ fontWeight: 500 }}>{v === undefined || v === null || v === '' ? '—' : String(v)}</div>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setViewTarget(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminBatchesPage() {
  return (
    <AdminLayout>
      <BatchesInner />
    </AdminLayout>
  );
}
