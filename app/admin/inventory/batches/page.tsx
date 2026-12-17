'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { formatDateTime, formatMoney } from '../../../../lib/payments';
import { formatDateOnly } from '../../../../lib/procurement';
import { errorStatus } from '../../../../lib/warehouse';
import {
  BATCH_QC_STATUSES,
  BATCH_SORT_OPTIONS,
  BATCH_STATUSES,
  daysToExpiryTone,
  formatDaysToExpiry,
  formatExpiryDate,
  formatQty,
  inventoryErrorMessage,
  qcTone,
} from '../../../../lib/inventory-batches';
import { batchService } from '../../../../services/inventory/batch.service';
import { createBatchWriteOff, refreshWarehouseStockForSkus, submitBatchQC } from '../../../../services/warehouse.service';
import type { InventoryBatch } from '../../../../types/inventory.types';
import type { WarehouseQcRequest, WarehouseWriteOffRequest } from '../../../../types/warehouse.types';


function BatchesInner() {
  const { accessToken, logout } = useAuth();
  const [rows, setRows] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [sku, setSku] = useState('');
  const [debouncedSku, setDebouncedSku] = useState('');
  const [qcStatus, setQcStatus] = useState('');
  const [status, setStatus] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [debouncedWarehouse, setDebouncedWarehouse] = useState('');
  const [expiringBefore, setExpiringBefore] = useState('');
  // Primary and optional secondary sort; both are sent as repeated `sort` params.
  const [sort, setSort] = useState('expiryDate,asc');
  const [thenSort, setThenSort] = useState('batchNo,asc');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [viewTarget, setViewTarget] = useState<InventoryBatch | null>(null);
  const [actionTarget, setActionTarget] = useState<InventoryBatch | null>(null);
  const [actionType, setActionType] = useState<'qc' | 'writeoff'>('qc');
  const [actionNotes, setActionNotes] = useState('');
  const [qcResult, setQcResult] = useState<WarehouseQcRequest['result']>('PASSED');
  const [writeOffQuantity, setWriteOffQuantity] = useState('');
  const [writeOffReason, setWriteOffReason] = useState('');
  const [writeOffType, setWriteOffType] = useState<WarehouseWriteOffRequest['type']>('DAMAGE');
  const [actionError, setActionError] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Text filters wait for typing to pause; every filter change returns to page 1.
  useEffect(() => {
    const t = setTimeout(() => {
      const nextSku = sku.trim();
      const nextWarehouse = warehouse.trim();
      if (nextSku === debouncedSku && nextWarehouse === debouncedWarehouse) return;
      setDebouncedSku(nextSku);
      setDebouncedWarehouse(nextWarehouse);
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [sku, warehouse, debouncedSku, debouncedWarehouse]);

  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    if (!accessToken) {
      setLoading(false);
      setRows([]);
      setError('Your session has expired. Please sign in again.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await batchService.list(
        {
          sku: debouncedSku,
          qcStatus,
          status,
          warehouse: debouncedWarehouse,
          expiringBefore: expiringBefore || undefined,
          page,
          size,
          sort: thenSort && thenSort.split(',')[0] !== sort.split(',')[0] ? [sort, thenSort] : [sort],
        },
        accessToken,
      );
      if (id !== requestId.current) return; // a newer request has started
      const content = Array.isArray(res?.content) ? res.content : [];
      const pages = res?.totalPages ?? 0;
      // A filter or a deletion elsewhere can leave us past the last page.
      if (content.length === 0 && page > 0 && page >= pages) {
        setPage(Math.max(0, pages - 1));
        return;
      }
      setRows(content);
      setTotalElements(res?.totalElements ?? content.length);
      setTotalPages(pages);
    } catch (err: unknown) {
      if (id !== requestId.current) return;
      const { message, unauthenticated } = inventoryErrorMessage(err, 'inventory batches');
      setRows([]);
      setTotalElements(0);
      setTotalPages(0);
      setError(message);
      if (unauthenticated) logout();
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    // reloadKey forces a refetch from the Refresh button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, debouncedSku, qcStatus, status, debouncedWarehouse, expiringBefore, page, size, sort, thenSort, reloadKey, logout]);

  const hasFilters = Boolean(sku.trim() || qcStatus || status || warehouse.trim() || expiringBefore);
  const clearFilters = () => {
    setSku('');
    setWarehouse('');
    setDebouncedSku('');
    setDebouncedWarehouse('');
    setQcStatus('');
    setStatus('');
    setExpiringBefore('');
    setPage(0);
  };

  useEffect(() => {
    load();
  }, [load]);

  // Highlight only batches the API says expire within 30 days; no expiry → no highlight.
  const isNearExpiry = (b: InventoryBatch) =>
    typeof b.daysToExpiry === 'number' && Number.isFinite(b.daysToExpiry) && b.daysToExpiry <= 30 && b.status !== 'EXPIRED';

  const openAction = (batch: InventoryBatch, type: 'qc' | 'writeoff') => {
    setActionTarget(batch);
    setActionType(type);
    setActionNotes('');
    setQcResult('PASSED');
    setWriteOffQuantity('');
    setWriteOffReason('');
    setWriteOffType('DAMAGE');
    setActionError('');
  };

  const availableForWriteOff = (batch: InventoryBatch) => batch.qtyFree ?? batch.qtyAvailable ?? 0;

  const submitAction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!actionTarget || !accessToken || submittingAction) return;
    setActionError('');
    if (actionType === 'qc' && !actionNotes.trim()) {
      setActionError('Inspection notes are required.');
      return;
    }
    const quantity = Number(writeOffQuantity);
    if (actionType === 'writeoff' && (
      !Number.isInteger(quantity)
      || quantity <= 0
      || quantity > availableForWriteOff(actionTarget)
      || !writeOffReason.trim()
    )) {
      setActionError(`Enter a whole quantity from 1 to ${availableForWriteOff(actionTarget)} and provide a reason.`);
      return;
    }
    setSubmittingAction(true);
    try {
      if (actionType === 'qc') {
        await submitBatchQC(actionTarget.publicId, { notes: actionNotes.trim(), result: qcResult }, accessToken);
        showToast(`QC inspection recorded as ${qcResult}.`);
      } else {
        await createBatchWriteOff(actionTarget.publicId, {
          quantity,
          reason: writeOffReason.trim(),
          type: writeOffType,
        }, accessToken);
        showToast('Batch write-off recorded.');
      }
      setActionTarget(null);
      let stockRefreshError = '';
      try {
        await refreshWarehouseStockForSkus(actionTarget.sku ? [actionTarget.sku] : [], accessToken);
      } catch (refreshError: unknown) {
        stockRefreshError = refreshError instanceof Error ? refreshError.message : 'stock refresh failed';
      }
      await load();
      window.dispatchEvent(new Event('warehouse:inventory-changed'));
      if (stockRefreshError) {
        setError(`Warehouse action succeeded, but stock could not be refreshed: ${stockRefreshError}`);
      }
    } catch (cause: unknown) {
      if (errorStatus(cause) === 401) logout();
      setActionError(cause instanceof Error ? cause.message : 'Warehouse action failed.');
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Batches</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Inventory batches, QC status, and expiry tracking.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/admin/inventory" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Inventory
          </Link>
          <button type="button" className="btn ghost small" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error" role="alert" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}>Try again</button>
        </div>
      )}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Batches ({totalElements})</h3>
        </div>
        <div className="batch-filters" role="search" aria-label="Filter batches">
          <label className="batch-filter">
            <span>SKU</span>
            <input placeholder="e.g. THK-500G" value={sku} maxLength={40} onChange={(e) => setSku(e.target.value)} aria-label="Filter by SKU" />
          </label>
          <label className="batch-filter">
            <span>Warehouse</span>
            <input placeholder="Code, e.g. PAT-01" value={warehouse} maxLength={32} onChange={(e) => setWarehouse(e.target.value)} aria-label="Filter by warehouse code" />
          </label>
          <label className="batch-filter">
            <span>QC status</span>
            <select value={qcStatus} onChange={(e) => { setQcStatus(e.target.value); setPage(0); }} aria-label="Filter by QC status">
              <option value="">All</option>
              {BATCH_QC_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="batch-filter">
            <span>Batch status</span>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} aria-label="Filter by batch status">
              <option value="">All</option>
              {BATCH_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="batch-filter">
            <span>Expiring on or before</span>
            <input type="date" value={expiringBefore} onChange={(e) => { setExpiringBefore(e.target.value); setPage(0); }} aria-label="Expiring on or before" />
          </label>
          <label className="batch-filter">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }} aria-label="Sort by">
              {BATCH_SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="batch-filter">
            <span>Then by</span>
            <select value={thenSort} onChange={(e) => { setThenSort(e.target.value); setPage(0); }} aria-label="Then sort by">
              <option value="">—</option>
              {BATCH_SORT_OPTIONS.filter((o) => o.value.split(',')[0] !== sort.split(',')[0]).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          {hasFilters && (
            <button type="button" className="btn ghost small batch-filter-clear" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Batch No</th>
                <th>Product / Variant</th>
                <th>SKU</th>
                <th>Warehouse</th>
                <th>Mfg date</th>
                <th>Expiry</th>
                <th>Days to expiry</th>
                <th>QC</th>
                <th className="text-right" title="Received">Recv</th>
                <th className="text-right" title="Available (good stock incl. reserved)">Avail</th>
                <th className="text-right" title="Reserved">Resv</th>
                <th className="text-right" title="Free = available − reserved">Free</th>
                <th className="text-right" title="Damaged">Dmg</th>
                <th className="text-right">Unit cost</th>
                <th>Status</th>
                <th>Sellable</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={17} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading batches...</td></tr>
              ) : error ? (
                <tr><td colSpan={17} className="muted" style={{ textAlign: 'center', padding: 32 }}>Batches could not be loaded.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={17} className="muted" style={{ textAlign: 'center', padding: 32 }}>
                  {hasFilters ? 'No batches match these filters.' : 'No batches found.'}
                  {hasFilters && <> <button type="button" className="btn ghost small" onClick={clearFilters} style={{ marginLeft: 8 }}>Clear filters</button></>}
                </td></tr>
              ) : (
                rows.map((b) => (
                  <tr key={b.publicId} className="batch-row" style={isNearExpiry(b) ? { background: '#fff7ed' } : undefined}>
                    <td className="batch-mono">{b.batchNo || '—'}</td>
                    <td className="batch-product">
                      <b>{b.productName || '—'}</b>
                      {b.variantName && <small>{b.variantName}</small>}
                    </td>
                    <td className="batch-mono">{b.sku || '—'}</td>
                    <td>{b.warehouseCode || '—'}</td>
                    <td className="batch-nowrap">{b.manufacturingDate ? formatDateOnly(b.manufacturingDate) : '—'}</td>
                    <td className={`batch-nowrap${b.expiryDate ? '' : ' muted'}`}>{formatExpiryDate(b.expiryDate)}</td>
                    <td>
                      <span className={`badge ${daysToExpiryTone(b.daysToExpiry)}`}>{formatDaysToExpiry(b.daysToExpiry)}</span>
                    </td>
                    <td className="batch-qc">
                      <span className={`badge ${qcTone(b.qcStatus)}`}>{b.qcStatus || '—'}</span>
                      {b.qcCheckedAt && <small>{formatDateTime(b.qcCheckedAt)}</small>}
                      {b.qcNotes && <small className="batch-qc-notes" title={b.qcNotes}>{b.qcNotes}</small>}
                    </td>
                    <td className="text-right">{formatQty(b.qtyReceived)}</td>
                    <td className="text-right">{formatQty(b.qtyAvailable)}</td>
                    <td className="text-right">{formatQty(b.qtyReserved)}</td>
                    <td className="text-right"><b>{formatQty(b.qtyFree)}</b></td>
                    <td className="text-right">{formatQty(b.qtyDamaged)}</td>
                    <td className="text-right batch-nowrap">{formatMoney(b.unitCost)}</td>
                    <td><span className={`badge ${b.status === 'EXPIRED' ? 'red' : b.status ? 'green' : 'gray'}`}>{b.status || '—'}</span></td>
                    <td>
                      {b.sellable === undefined || b.sellable === null
                        ? <span className="muted">—</span>
                        : <span className={`badge ${b.sellable ? 'green' : 'saffron'}`}>{b.sellable ? 'Sellable' : 'Not sellable'}</span>}
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="icon-btn" onClick={() => setViewTarget(b)} title="View details">
                          <span style={{ fontSize: 12 }}>View</span>
                        </button>
                        {b.qcStatus === 'PENDING' && <button type="button" className="icon-btn" onClick={() => openAction(b, 'qc')}>Inspect QC</button>}
                        {availableForWriteOff(b) > 0 && <button type="button" className="icon-btn danger" onClick={() => openAction(b, 'writeoff')}>Write off</button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements.toLocaleString()} total)</div>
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
                'Batch ID': viewTarget.publicId,
                'Product': viewTarget.productName,
                'SKU': viewTarget.sku,
                'Variant': viewTarget.variantName,
                'Warehouse': viewTarget.warehouseCode,
                'Status': viewTarget.status,
                'QC Status': viewTarget.qcStatus,
                'QC Checked At': formatDateTime(viewTarget.qcCheckedAt),
                'QC Notes': viewTarget.qcNotes,
                'Manufacturing Date': formatDateOnly(viewTarget.manufacturingDate),
                'Expiry Date': formatExpiryDate(viewTarget.expiryDate),
                'Days to Expiry': formatDaysToExpiry(viewTarget.daysToExpiry),
                'Received': viewTarget.qtyReceived,
                'Available': viewTarget.qtyAvailable,
                'Reserved': viewTarget.qtyReserved,
                'Free': viewTarget.qtyFree,
                'Damaged': viewTarget.qtyDamaged,
                'Sellable': viewTarget.sellable === undefined || viewTarget.sellable === null ? undefined : viewTarget.sellable ? 'Yes' : 'No',
                'Unit Cost': formatMoney(viewTarget.unitCost),
                'Created At': formatDateTime(viewTarget.createdAt),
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

      {actionTarget && (
        <div className="modal-backdrop" onClick={() => !submittingAction && setActionTarget(null)}>
          <form className="modal" onClick={(event) => event.stopPropagation()} onSubmit={submitAction} style={{ maxWidth: 520 }}>
            <h3>{actionType === 'qc' ? 'Quality Control Inspection' : 'Confirm Batch Write-Off'}</h3>
            <p className="muted" style={{ marginBottom: 12 }}>
              {actionTarget.batchNo} · {actionTarget.productName || actionTarget.sku || 'Warehouse batch'}
              {actionType === 'writeoff' ? ` · available ${availableForWriteOff(actionTarget)}` : ''}
            </p>
            {actionError && <div className="auth-error" role="alert" style={{ marginBottom: 12 }}>{actionError}</div>}
            {actionType === 'qc' ? (
              <>
                <label className="field">Inspection result *
                  <select value={qcResult} onChange={(event) => setQcResult(event.target.value as WarehouseQcRequest['result'])} disabled={submittingAction}>
                    <option value="PASSED">PASSED</option>
                    <option value="FAILED">FAILED</option>
                  </select>
                </label>
                <label className="field">Inspection notes *
                  <textarea rows={4} value={actionNotes} onChange={(event) => setActionNotes(event.target.value)} required maxLength={1000} disabled={submittingAction} />
                </label>
                <p className="warehouse-note">Passed batches become sellable. Failed batches are written off as damaged.</p>
              </>
            ) : (
              <>
                <label className="field">Write-off quantity *
                  <input type="number" min="1" max={availableForWriteOff(actionTarget)} step="1" value={writeOffQuantity} onChange={(event) => setWriteOffQuantity(event.target.value)} required disabled={submittingAction} />
                </label>
                <label className="field">Reason *
                  <textarea rows={3} value={writeOffReason} onChange={(event) => setWriteOffReason(event.target.value)} required maxLength={1000} disabled={submittingAction} />
                </label>
                <label className="field">Write-off type *
                  <select value={writeOffType} onChange={(event) => setWriteOffType(event.target.value as WarehouseWriteOffRequest['type'])} disabled={submittingAction}>
                    <option value="DAMAGE">DAMAGE</option>
                    <option value="EXPIRED">EXPIRED</option>
                  </select>
                </label>
                <p className="warehouse-note">This action updates the batch and inventory immediately and cannot be undone.</p>
              </>
            )}
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setActionTarget(null)} disabled={submittingAction}>Cancel</button>
              <button type="submit" className="btn primary" disabled={submittingAction}>
                {submittingAction ? 'Submitting…' : actionType === 'qc' ? 'Submit inspection' : 'Confirm write-off'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function AdminBatchesPage() {
  return (
    <AdminLayout requireWarehouse>
      <BatchesInner />
    </AdminLayout>
  );
}
