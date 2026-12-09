'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { adjustmentService } from '../../../../services/inventory/adjustment.service';
import { batchService } from '../../../../services/inventory/batch.service';
import { createWarehouseStockAdjustment, refreshWarehouseStockForSkus } from '../../../../services/warehouse.service';
import type { InventoryAdjustment, InventoryBatch } from '../../../../types/inventory.types';

const TABS = [
  { key: '', label: 'All Adjustments' },
  { key: 'PENDING_APPROVAL', label: 'Pending Approval' },
  { key: 'APPLIED', label: 'Applied' },
  { key: 'REJECTED', label: 'Rejected' },
];

function formatAdjustmentValue(value: InventoryAdjustment['value']): string {
  if (value === undefined || value === null) return '—';
  if (typeof value === 'number') return String(value);
  const amount = value.amount ?? (value.amountMinor !== undefined ? (value.amountMinor / 100).toFixed(2) : undefined);
  if (amount === undefined) return '—';
  return `${value.currency ? `${value.currency} ` : ''}${amount}`;
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function AdjustmentApprovalsInner() {
  const { accessToken, user, isAdmin, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('');
  const [rows, setRows] = useState<InventoryAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sort, setSort] = useState('createdAt,desc');
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [viewTarget, setViewTarget] = useState<InventoryAdjustment | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<InventoryAdjustment | null>(null);
  const [decisionType, setDecisionType] = useState<'approve' | 'reject'>('approve');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [batchId, setBatchId] = useState('');
  const [quantityDelta, setQuantityDelta] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestConfirmOpen, setRequestConfirmOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const load = useCallback(async () => {
    if (authLoading) return;
    if (!accessToken) {
      setRows([]);
      setTotalElements(0);
      setTotalPages(0);
      setLoading(false);
      setError('You are not authenticated. Please log in with an Admin or Super Admin account.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await adjustmentService.list(
        { status: activeTab || undefined, page, size, sort },
        accessToken,
      );
      setRows(res?.content ?? []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(res?.totalPages ?? 0);
      setPage(res?.page ?? page);
      setSize(res?.size ?? size);
    } catch (err: unknown) {
      setRows([]);
      setTotalElements(0);
      setTotalPages(0);
      const status = typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : undefined;
      if (status === 401) {
        setError('Your Admin session is invalid or expired. Please sign in again, then reload adjustments.');
      } else if (status === 403) {
        setError('Access denied. This page requires the ADMIN or SUPER_ADMIN role.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load adjustments');
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeTab, authLoading, page, size, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setBatchesLoading(true);
    setBatchError('');
    batchService.list({ page: 0, size: 100, sort: 'expiryDate,ASC' }, accessToken)
      .then((response) => {
        if (active) setBatches(response.content ?? []);
      })
      .catch((cause: unknown) => {
        if (active) setBatchError(cause instanceof Error ? cause.message : 'Failed to load batches.');
      })
      .finally(() => { if (active) setBatchesLoading(false); });
    return () => { active = false; };
  }, [accessToken]);

  const changeStatus = (status: string) => {
    setActiveTab(status);
    setPage(0);
  };

  const isSelfRequester = (adj: InventoryAdjustment) => {
    const requester = adj.requestedBy;
    if (!requester) return false;
    const userId = user?.id !== undefined ? String(user.id) : '';
    const userEmail = user?.email ? String(user.email) : '';
    return requester === userId || requester === userEmail;
  };

  const openDecision = (adj: InventoryAdjustment, type: 'approve' | 'reject') => {
    setDecisionTarget(adj);
    setDecisionType(type);
    setNote('');
    setDecisionError('');
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    if (!note.trim()) {
      setDecisionError('Decision note is required.');
      return;
    }
    if (isSelfRequester(decisionTarget)) {
      setDecisionError('You cannot approve or reject your own adjustment request.');
      return;
    }
    setSaving(true);
    setDecisionError('');
    try {
      if (decisionType === 'approve') {
        await adjustmentService.approve(decisionTarget.publicId, { note: note.trim() }, accessToken);
        showToast('Adjustment approved.');
      } else {
        await adjustmentService.reject(decisionTarget.publicId, { note: note.trim() }, accessToken);
        showToast('Adjustment rejected.');
      }
      setDecisionTarget(null);
      load();
    } catch (err: unknown) {
      setDecisionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const selectedBatch = batches.find((batch) => batch.publicId === batchId) ?? null;

  const submitAdjustment = async () => {
    if (!accessToken || !selectedBatch) return;
    const delta = Number(quantityDelta);
    if (!Number.isInteger(delta) || delta === 0 || !adjustmentReason.trim()) {
      setRequestError('Enter a non-zero whole number adjustment and a reason.');
      setRequestConfirmOpen(false);
      return;
    }
    if (delta < 0 && Math.abs(delta) > (selectedBatch.qtyFree ?? selectedBatch.qtyAvailable ?? 0)) {
      setRequestError('A negative adjustment cannot exceed the batch free quantity.');
      setRequestConfirmOpen(false);
      return;
    }
    setRequesting(true);
    setRequestError('');
    try {
      const result = await createWarehouseStockAdjustment({
        batchId: selectedBatch.publicId,
        quantityDelta: delta,
        reason: adjustmentReason.trim(),
      }, accessToken);
      if (result.status === 'APPLIED') showToast('Adjustment applied.');
      else if (result.status === 'PENDING_APPROVAL') showToast('Adjustment submitted for ADMIN approval.');
      else showToast('Adjustment submitted; the backend did not return a status. Refresh to verify.');
      setRequestOpen(false);
      setRequestConfirmOpen(false);
      setBatchId('');
      setQuantityDelta('');
      setAdjustmentReason('');
      let stockRefreshError = '';
      try {
        await refreshWarehouseStockForSkus(selectedBatch.sku ? [selectedBatch.sku] : [], accessToken);
      } catch (refreshError: unknown) {
        stockRefreshError = refreshError instanceof Error ? refreshError.message : 'stock refresh failed';
      }
      await load();
      window.dispatchEvent(new Event('warehouse:inventory-changed'));
      if (stockRefreshError) {
        setError(`Adjustment was submitted successfully, but stock could not be refreshed: ${stockRefreshError}`);
      }
    } catch (cause: unknown) {
      setRequestConfirmOpen(false);
      setRequestError(cause instanceof Error ? cause.message : 'Failed to submit stock adjustment.');
    } finally {
      setRequesting(false);
    }
  };

  const statusBadge = (status: string) => {
    const cls = status === 'APPLIED' ? 'green' : status === 'REJECTED' ? 'red' : 'saffron';
    return <span className={`badge ${cls}`}>{status}</span>;
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Stock Adjustments</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Request batch stock changes and review adjustment decisions.</p>
        </div>
        <Link href="/admin/inventory" className="btn ghost">
          <ArrowLeft size={16} /> Back to Inventory
        </Link>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}
      {requestError && !requestOpen && <div className="auth-error" role="alert" style={{ marginBottom: 16 }}>{requestError}</div>}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <button type="button" className="btn primary" onClick={() => { setRequestOpen(true); setRequestError(''); }}>Request stock adjustment</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }} role="tablist" aria-label="Adjustment status">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`btn ${activeTab === t.key ? 'primary' : 'ghost'} small`}
            onClick={() => changeStatus(t.key)}
            role="tab"
            aria-selected={activeTab === t.key}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Adjustments ({totalElements})</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            Sort
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }} aria-label="Sort adjustments">
              <option value="createdAt,desc">Newest first</option>
              <option value="createdAt,asc">Oldest first</option>
            </select>
          </label>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Adjustment ID</th>
                <th>Batch Number</th>
                <th>SKU</th>
                <th>Batch ID</th>
                <th>Quantity Change</th>
                <th>Reason</th>
                <th>Requested By</th>
                <th>Requested Date</th>
                <th>Adjustment Value</th>
                <th>Status</th>
                <th>Decided By</th>
                <th>Decision Date</th>
                <th>Decision Note</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading adjustments...</td></tr>
              ) : error ? (
                <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 32 }}>Adjustments could not be loaded.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={14} className="muted" style={{ textAlign: 'center', padding: 32 }}>No adjustments found.</td></tr>
              ) : (
                rows.map((a) => {
                  const self = isSelfRequester(a);
                  return (
                    <tr key={a.publicId}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{a.publicId}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{a.batchNo || '—'}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{a.sku || '—'}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{a.batchId || '—'}</td>
                      <td>{a.quantityDelta ?? '—'}</td>
                      <td style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason || '—'}</td>
                      <td>{a.requestedBy || '—'}</td>
                      <td style={{ fontSize: 12 }}>{formatDate(a.createdAt)}</td>
                      <td>{formatAdjustmentValue(a.value)}</td>
                      <td>{statusBadge(a.status || '')}</td>
                      <td>{a.decidedBy || '—'}</td>
                      <td style={{ fontSize: 12 }}>{formatDate(a.decidedAt)}</td>
                      <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.decisionNote || '—'}</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          <button type="button" className="icon-btn" onClick={() => setViewTarget(a)}>View</button>
                          {isAdmin && a.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ background: '#e8f5ee', color: 'var(--green-dark)' }}
                                disabled={self}
                                title={self ? 'Cannot approve your own request' : 'Approve'}
                                onClick={() => openDecision(a, 'approve')}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger"
                                disabled={self}
                                title={self ? 'Cannot reject your own request' : 'Reject'}
                                onClick={() => openDecision(a, 'reject')}
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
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
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <h3>Adjustment Details</h3>
            <div className="modal-grid">
              {Object.entries({
                'Public ID': viewTarget.publicId,
                'SKU': viewTarget.sku,
                'Batch ID': viewTarget.batchId,
                'Batch No': viewTarget.batchNo,
                'Qty Delta': viewTarget.quantityDelta,
                'Reason': viewTarget.reason,
                'Requester': viewTarget.requestedBy,
                'Status': viewTarget.status,
                'Adjustment Value': formatAdjustmentValue(viewTarget.value),
                'Requested Date': formatDate(viewTarget.createdAt),
                'Decision Date': formatDate(viewTarget.decidedAt),
                'Decided By': viewTarget.decidedBy,
                'Decision Note': viewTarget.decisionNote,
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

      {decisionTarget && (
        <div className="modal-backdrop" onClick={() => !saving && setDecisionTarget(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submitDecision} style={{ maxWidth: 440 }}>
            <h3>{decisionType === 'approve' ? 'Approve Adjustment' : 'Reject Adjustment'}</h3>
            <p className="muted" style={{ marginBottom: 12 }}>
              {decisionTarget.sku} — delta {decisionTarget.quantityDelta}
            </p>
            {decisionError && <div className="auth-error" style={{ marginBottom: 12 }}>{decisionError}</div>}
            {isSelfRequester(decisionTarget) && (
              <div className="auth-error" style={{ marginBottom: 12 }}>
                You cannot {decisionType} your own adjustment request.
              </div>
            )}

            {requestOpen && (
              <div className="modal-backdrop" onClick={() => !requesting && setRequestOpen(false)}>
                <form className="modal" onClick={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); setRequestError(''); setRequestConfirmOpen(true); }} style={{ maxWidth: 520 }}>
                  <h3>Request Stock Adjustment</h3>
                  {requestError && <div className="auth-error" role="alert" style={{ marginBottom: 12 }}>{requestError}</div>}
                  {batchError && <div className="auth-error" role="alert" style={{ marginBottom: 12 }}>{batchError}</div>}
                  <label className="field">Batch *
                    <select required value={batchId} onChange={(event) => setBatchId(event.target.value)} disabled={batchesLoading || requesting}>
                      <option value="">{batchesLoading ? 'Loading batches…' : 'Select a batch'}</option>
                      {batches.map((batch) => <option key={batch.publicId} value={batch.publicId}>
                        {batch.batchNo} · {batch.productName || batch.sku || 'Product'} · free {batch.qtyFree ?? batch.qtyAvailable ?? '—'} · QC {batch.qcStatus || '—'}
                      </option>)}
                    </select>
                  </label>
                  {selectedBatch && (
                    <div className="warehouse-receipt-order-summary">
                      <span>Product: {selectedBatch.productName || '—'}</span>
                      <span>SKU: {selectedBatch.sku || '—'}</span>
                      <span>Available: {selectedBatch.qtyAvailable ?? '—'}</span>
                      <span>Free: {selectedBatch.qtyFree ?? '—'}</span>
                      <span>Unit cost: {selectedBatch.unitCost ?? '—'}</span>
                    </div>
                  )}
                  <label className="field">Quantity change *
                    <input type="number" step="1" value={quantityDelta} onChange={(event) => setQuantityDelta(event.target.value)} required disabled={requesting} placeholder="Positive to add, negative to remove" />
                  </label>
                  <label className="field">Reason *
                    <textarea rows={3} value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} required maxLength={1000} disabled={requesting} />
                  </label>
                  <p className="warehouse-note">Some adjustments are applied immediately; others require ADMIN approval. The backend response determines the status.</p>
                  <div className="modal-actions">
                    <button type="button" className="btn ghost" onClick={() => setRequestOpen(false)} disabled={requesting}>Cancel</button>
                    <button type="submit" className="btn primary" disabled={!selectedBatch || !quantityDelta || !adjustmentReason.trim() || requesting}>Review adjustment</button>
                  </div>
                </form>
              </div>
            )}

            {requestConfirmOpen && selectedBatch && (
              <div className="modal-backdrop" onClick={() => !requesting && setRequestConfirmOpen(false)} style={{ zIndex: 130 }}>
                <section className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-adjustment-title" onClick={(event) => event.stopPropagation()} style={{ maxWidth: 440 }}>
                  <h3 id="confirm-adjustment-title">Confirm stock adjustment</h3>
                  <p>Apply a quantity change of <strong>{quantityDelta}</strong> to batch <strong>{selectedBatch.batchNo}</strong>?</p>
                  <p className="muted">{adjustmentReason}</p>
                  {requestError && <div className="auth-error" role="alert">{requestError}</div>}
                  <div className="modal-actions">
                    <button type="button" className="btn ghost" onClick={() => setRequestConfirmOpen(false)} disabled={requesting}>Back</button>
                    <button type="button" className="btn primary" onClick={() => void submitAdjustment()} disabled={requesting}>
                      {requesting ? 'Submitting…' : 'Confirm adjustment'}
                    </button>
                  </div>
                </section>
              </div>
            )}
            <label className="field">
              Decision Note *
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
                disabled={isSelfRequester(decisionTarget)}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setDecisionTarget(null)} disabled={saving}>Cancel</button>
              <button
                type="submit"
                className="btn primary"
                disabled={saving || isSelfRequester(decisionTarget)}
              >
                {saving ? 'Submitting...' : decisionType === 'approve' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function AdminAdjustmentApprovalsPage() {
  return (
    <AdminLayout requireWarehouse>
      <AdjustmentApprovalsInner />
    </AdminLayout>
  );
}
