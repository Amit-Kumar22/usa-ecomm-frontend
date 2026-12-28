'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminReturnService } from '../../../services/admin/admin-return.service';
import { ADMIN_RETURN_STATUSES, adminReturnError, loadAdminReturnOrder } from '../../../lib/admin-returns';
import { isLabelFile, returnLabelFilename, saveBlob } from '../../../lib/returns';
import type { AdminOrder } from '../../../types/admin-orders.types';
import type { AdminReturn } from '../../../types/admin-return.types';
import type { ReturnStatus } from '../../../types/return.types';
import AdminReturnsTable from './AdminReturnsTable';
import AdminReturnDetails, { type AdminReturnModalKind } from './AdminReturnDetails';
import ReturnSettingsPanel from './ReturnSettingsPanel';
import { RefundReturnModal, ReturnDecisionModal, UploadReturnLabelModal } from './AdminReturnActionModals';

type Tab = 'returns' | 'settings';
interface ToastState { type: 'success' | 'error'; message: string }

export default function AdminReturnsManager() {
  const { accessToken, isAdmin, logout } = useAuth();
  // Refunds and return settings are ADMIN/SUPER_ADMIN; SUPPORT does the other steps.
  const canManage = isAdmin;
  const [tab, setTab] = useState<Tab>('returns');

  const [rows, setRows] = useState<AdminReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ReturnStatus | ''>('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [orders, setOrders] = useState<Record<string, AdminOrder | null | undefined>>({});

  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminReturn | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailNotice, setDetailNotice] = useState('');

  const [modal, setModal] = useState<{ kind: AdminReturnModalKind; record: AdminReturn } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [labelError, setLabelError] = useState('');

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const handleAuth = useCallback((err: unknown): boolean => {
    if ((err as { status?: unknown } | null)?.status === 401) {
      showToast('error', 'Your session has expired. Please sign in again.');
      logout();
      return true;
    }
    return false;
  }, [logout, showToast]);

  /* ----- list ----- */
  const listSeq = useRef(0);
  const loadList = useCallback(async () => {
    if (!accessToken) return;
    const mine = ++listSeq.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminReturnService.getAdminReturns({ status, page, size }, accessToken);
      if (mine !== listSeq.current) return;
      const list = Array.isArray(res?.content) ? res.content : [];
      setRows(list);
      setTotalElements(typeof res?.totalElements === 'number' ? res.totalElements : list.length);
      setTotalPages(Math.max(1, typeof res?.totalPages === 'number' ? res.totalPages : 1));
    } catch (err) {
      if (mine !== listSeq.current) return;
      if (handleAuth(err)) return;
      setError(adminReturnError(err, 'Returns could not be loaded.'));
      setRows([]);
    } finally {
      if (mine === listSeq.current) setLoading(false);
    }
  }, [accessToken, status, page, size, handleAuth]);

  useEffect(() => { if (tab === 'returns') void loadList(); }, [loadList, tab]);
  useEffect(() => {
    if (!loading && page > 0 && page >= totalPages) setPage(totalPages - 1);
  }, [loading, page, totalPages]);

  // Customer and product names come from each return's order, a few at a time.
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const loadOrders = useCallback((ids: string[]) => {
    if (!accessToken) return;
    const missing = Array.from(new Set(ids)).filter((id) => id && !(id in ordersRef.current));
    if (missing.length === 0) return;
    setOrders((prev) => ({ ...prev, ...Object.fromEntries(missing.map((id) => [id, undefined])) }));
    let next = 0;
    const worker = async () => {
      while (next < missing.length) {
        const id = missing[next++];
        const order = await loadAdminReturnOrder(id, accessToken);
        setOrders((prev) => ({ ...prev, [id]: order }));
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, missing.length) }, worker));
  }, [accessToken]);

  useEffect(() => {
    loadOrders(rows.map((r) => r.orderId).filter((id): id is string => Boolean(id)));
  }, [rows, loadOrders]);

  /* ----- details ----- */
  const detailSeq = useRef(0);
  const loadDetail = useCallback(async (id: string, quiet = false) => {
    if (!accessToken) return;
    const mine = ++detailSeq.current;
    if (!quiet) { setDetailLoading(true); setDetail(null); }
    setDetailError('');
    try {
      const rec = await adminReturnService.getAdminReturnDetails(id, accessToken);
      if (mine !== detailSeq.current) return;
      setDetail(rec);
      if (rec.orderId) loadOrders([rec.orderId]);
    } catch (err) {
      if (mine !== detailSeq.current) return;
      if (handleAuth(err)) return;
      setDetailError(adminReturnError(err, 'This return could not be loaded.'));
    } finally {
      if (mine === detailSeq.current) setDetailLoading(false);
    }
  }, [accessToken, handleAuth, loadOrders]);

  const openDetails = (record: AdminReturn) => {
    setDetailsId(record.returnId);
    setDetail(record);
    setDetailNotice('');
    setLabelError('');
    void loadDetail(record.returnId, true);
  };

  const closeDetails = () => {
    detailSeq.current += 1;
    setDetailsId(null);
    setDetail(null);
    setDetailError('');
    setDetailNotice('');
    setLabelError('');
  };

  /* ----- actions ----- */
  const afterAction = (updated: AdminReturn | null, message: string) => {
    const target = modal?.record;
    setModal(null);
    showToast('success', message);
    if (detailsId && target && target.returnId === detailsId) {
      if (updated?.returnId) setDetail(updated);
      setDetailNotice(message);
      void loadDetail(detailsId, true);
    }
    void loadList();
  };

  const onStale = () => {
    void loadList();
    if (detailsId) void loadDetail(detailsId, true);
  };

  const downloadLabel = async (record: AdminReturn) => {
    if (downloadingId) return;
    setDownloadingId(record.returnId);
    setLabelError('');
    try {
      const blob = await adminReturnService.downloadAdminReturnLabel(record.returnId, accessToken);
      if (!isLabelFile(blob)) throw new Error('The label file could not be read.');
      saveBlob(blob, returnLabelFilename(record.returnId, blob));
    } catch (err) {
      if (handleAuth(err)) return;
      const text = (err as { status?: unknown } | null)?.status === 404 ? 'No label has been uploaded for this return.' : adminReturnError(err, 'The label could not be downloaded.');
      if (detailsId === record.returnId) setLabelError(text);
      else showToast('error', text);
    } finally {
      setDownloadingId(null);
    }
  };

  const customerOf = (record: AdminReturn) => (record.orderId ? orders[record.orderId]?.customerName : null) ?? null;

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Returns</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Review return requests, send labels, receive items{canManage ? ' and refund' : ''}. The customer is emailed at each step.</p>
        </div>
        {tab === 'returns' && (
          <div className="combo-page-actions">
            <button type="button" className="btn ghost" onClick={() => void loadList()} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : undefined} /> Refresh
            </button>
          </div>
        )}
      </div>

      {toast && <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}

      <div className="apo-tabs" role="tablist" aria-label="Returns sections">
        <button type="button" role="tab" aria-selected={tab === 'returns'} className={tab === 'returns' ? 'is-active' : ''} onClick={() => setTab('returns')}>
          Returns{tab === 'returns' && !loading ? ` (${totalElements})` : ''}
        </button>
        {canManage && (
          <button type="button" role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'is-active' : ''} onClick={() => setTab('settings')}>
            Return settings
          </button>
        )}
      </div>

      {tab === 'settings' && canManage ? (
        <div role="tabpanel"><ReturnSettingsPanel token={accessToken} onToast={showToast} /></div>
      ) : (
        <div role="tabpanel">
          {error && (
            <div className="auth-error combo-page-error" role="alert">
              <span><AlertCircle size={14} /> {error}</span>
              <button type="button" className="btn ghost small" onClick={() => void loadList()}>Retry</button>
            </div>
          )}
          <div className="panel">
            <div className="panel-head">
              <h3>Return requests ({totalElements})</h3>
              <div className="panel-actions combo-filters">
                <select value={status} onChange={(e) => { setStatus(e.target.value as ReturnStatus | ''); setPage(0); }} aria-label="Filter by status">
                  {ADMIN_RETURN_STATUSES.map((s) => <option key={s.value || 'all'} value={s.value}>{s.label}</option>)}
                </select>
              </div>
            </div>
            <AdminReturnsTable
              rows={rows}
              orders={orders}
              canManage={canManage}
              loading={loading}
              page={Math.min(page, Math.max(0, totalPages - 1))}
              size={size}
              totalElements={totalElements}
              totalPages={totalPages}
              onPageChange={setPage}
              onSizeChange={(n) => { setSize(n); setPage(0); }}
              onView={openDetails}
              onAction={(record, kind) => setModal({ kind, record })}
              onDownload={(record) => void downloadLabel(record)}
            />
          </div>
        </div>
      )}

      {detailsId && (
        <AdminReturnDetails
          record={detail}
          canManage={canManage}
          order={detail?.orderId ? orders[detail.orderId] : null}
          loading={detailLoading}
          error={detailError}
          notice={detailNotice}
          downloading={downloadingId === detailsId}
          labelError={labelError}
          onRetry={() => void loadDetail(detailsId)}
          onClose={closeDetails}
          onAction={(kind) => { if (detail) { setDetailNotice(''); setModal({ kind, record: detail }); } }}
          onDownload={() => { if (detail) void downloadLabel(detail); }}
        />
      )}

      {modal && (modal.kind === 'approve' || modal.kind === 'reject' || modal.kind === 'receive') && (
        <ReturnDecisionModal kind={modal.kind} record={modal.record} token={accessToken} customerName={customerOf(modal.record)} onClose={() => setModal(null)} onDone={afterAction} onStale={onStale} />
      )}
      {modal?.kind === 'label' && (
        <UploadReturnLabelModal record={modal.record} token={accessToken} onClose={() => setModal(null)} onDone={afterAction} onStale={onStale} />
      )}
      {modal?.kind === 'refund' && canManage && (
        <RefundReturnModal record={modal.record} token={accessToken} customerName={customerOf(modal.record)} onClose={() => setModal(null)} onDone={afterAction} onStale={onStale} />
      )}
    </>
  );
}
