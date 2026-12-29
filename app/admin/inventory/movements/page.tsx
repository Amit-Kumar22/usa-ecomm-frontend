'use client';

import React, { useCallback, useEffect, useState } from 'react';
import PageSummary from '../../../../components/admin/PageSummary';
import { Download } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import StaffName from '../../../../components/admin/StaffName';
import { useAuth } from '../../../../context/AuthContext';
import { movementService } from '../../../../services/inventory/movement.service';
import type { InventoryMovement } from '../../../../types/inventory.types';

const MOVEMENT_TYPES = ['RECEIPT', 'RESERVE', 'RELEASE', 'PICK', 'SHIP', 'RETURN', 'ADJUSTMENT', 'DAMAGE', 'EXPIRED'];
const REFERENCE_TYPES = ['GOODS_RECEIPT', 'QUALITY_CHECK', 'ORDER', 'ADJUSTMENT', 'WRITE_OFF', 'SYSTEM'];

function LedgerInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [sku, setSku] = useState('');
  const [debouncedSku, setDebouncedSku] = useState('');
  const [batchId, setBatchId] = useState('');
  const [debouncedBatchId, setDebouncedBatchId] = useState('');
  const [type, setType] = useState('');
  const [referenceType, setReferenceType] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [debouncedReferenceId, setDebouncedReferenceId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('occurredAt,DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [viewTarget, setViewTarget] = useState<InventoryMovement | null>(null);
  const [exporting, setExporting] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSku(sku); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [sku]);
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedBatchId(batchId); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [batchId]);
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedReferenceId(referenceId); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [referenceId]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await movementService.list(
        {
          sku: debouncedSku,
          batchId: debouncedBatchId,
          type,
          referenceType,
          referenceId: debouncedReferenceId,
          from: from || undefined,
          to: to || undefined,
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
      setError(err instanceof Error ? err.message : 'Failed to load movements');
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedSku, debouncedBatchId, type, referenceType, debouncedReferenceId, from, to, page, size, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      const blob = await movementService.exportMovements(
        {
          sku: debouncedSku,
          batchId: debouncedBatchId,
          type,
          referenceType,
          referenceId: debouncedReferenceId,
          from: from || undefined,
          to: to || undefined,
        },
        accessToken,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'inventory-movements-export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Ledger exported.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Inventory Ledger</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Immutable inventory movement ledger.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn primary" onClick={handleExport} disabled={exporting}>
            <Download size={16} /> {exporting ? 'Exporting...' : 'Export Ledger'}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Movements ({totalElements})</h3>
          <div className="panel-actions" style={{ gap: 8 }}>
            <input placeholder="SKU" value={sku} onChange={(e) => setSku(e.target.value)} style={{ minWidth: 120 }} />
            <input placeholder="Batch ID" value={batchId} onChange={(e) => setBatchId(e.target.value)} style={{ minWidth: 150 }} />
            <select value={type} onChange={(e) => { setType(e.target.value); setPage(0); }}>
              <option value="">All Types</option>
              {MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={referenceType} onChange={(e) => { setReferenceType(e.target.value); setPage(0); }}>
              <option value="">All Ref Types</option>
              {REFERENCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input placeholder="Reference ID" value={referenceId} onChange={(e) => setReferenceId(e.target.value)} style={{ minWidth: 150 }} />
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} title="From" />
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} title="To" />
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }}>
              <option value="occurredAt,DESC">Occurred (Newest)</option>
              <option value="occurredAt,ASC">Occurred (Oldest)</option>
              <option value="type,ASC">Type (A-Z)</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Occurred At</th>
                <th>Type</th>
                <th>SKU</th>
                <th>Batch</th>
                <th>Qty</th>
                <th>Avail Δ</th>
                <th>Resv Δ</th>
                <th>Dmg Δ</th>
                <th>Avail After</th>
                <th>Resv After</th>
                <th>Reference</th>
                <th>Actor</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={13} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading movements...</td></tr>
              ) : error && rows.length === 0 ? (
                <tr><td colSpan={13} className="muted" style={{ textAlign: 'center', padding: 32 }}>Movements could not be loaded.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={13} className="muted" style={{ textAlign: 'center', padding: 32 }}>No movements found.</td></tr>
              ) : (
                rows.map((m) => (
                  <tr key={m.publicId}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{m.occurredAt ? new Date(m.occurredAt).toLocaleString() : '—'}</td>
                    <td><span className="badge">{m.type || '—'}</span></td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{m.sku || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{m.batchNo || m.batchId || '—'}</td>
                    <td>{m.quantity ?? '—'}</td>
                    <td>{m.availableDelta ?? '—'}</td>
                    <td>{m.reservedDelta ?? '—'}</td>
                    <td>{m.damagedDelta ?? '—'}</td>
                    <td>{m.availableAfter ?? '—'}</td>
                    <td>{m.reservedAfter ?? '—'}</td>
                    <td style={{ fontSize: 12 }}>{m.referenceType || '—'}{m.referenceId ? `: ${m.referenceId}` : ''}</td>
                    <td style={{ fontSize: 12 }}><StaffName id={m.actor} fallback="Unknown user" /></td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="icon-btn" onClick={() => setViewTarget(m)}>View</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div><PageSummary loading={loading} total={totalElements} error={error}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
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
            <h3>Movement Details</h3>
            <div className="modal-grid">
              {Object.entries({
                'Public ID': viewTarget.publicId,
                'Occurred At': viewTarget.occurredAt ? new Date(viewTarget.occurredAt).toLocaleString() : undefined,
                'Type': viewTarget.type,
                'SKU': viewTarget.sku,
                'Batch ID': viewTarget.batchId,
                'Batch No': viewTarget.batchNo,
                'Quantity': viewTarget.quantity,
                'Available Δ': viewTarget.availableDelta,
                'Reserved Δ': viewTarget.reservedDelta,
                'Damaged Δ': viewTarget.damagedDelta,
                'Available After': viewTarget.availableAfter,
                'Reserved After': viewTarget.reservedAfter,
                'Reference Type': viewTarget.referenceType,
                'Reference ID': viewTarget.referenceId,
                'Reason': viewTarget.reason,
                'Actor': <StaffName id={viewTarget.actor} fallback="Unknown user" showDetail />,
                'Warehouse': viewTarget.warehouseCode,
              }).map(([k, v]) => (
                <div key={k} className="field">
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{k}</span>
                  <div style={{ fontWeight: 500 }}>{v === undefined || v === null || v === '' ? '—' : React.isValidElement(v) ? v : String(v)}</div>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setViewTarget(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminInventoryLedgerPage() {
  return (
    <AdminLayout>
      <LedgerInner />
    </AdminLayout>
  );
}
