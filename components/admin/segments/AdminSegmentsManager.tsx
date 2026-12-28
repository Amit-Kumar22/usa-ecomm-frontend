'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Download, Edit3, Eye, Plus, RefreshCw, Search, TicketPercent, Trash2, Users, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import AdminRowActions from '../AdminRowActions';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { adminSegmentError, countText, customersText, describeRules } from '../../../lib/admin-segments';
import { formatReturnDate } from '../../../lib/returns';
import type { Segment } from '../../../types/admin-segment.types';
import DeleteSegmentDialog from './DeleteSegmentDialog';
import SegmentBuilder from './SegmentBuilder';
import SegmentCouponsModal from './SegmentCouponsModal';
import SegmentCustomersModal from './SegmentCustomersModal';
import SegmentDetails from './SegmentDetails';
import SegmentExport from './SegmentExport';

type Dialog =
  | { type: 'create' }
  | { type: 'details' | 'edit' | 'customers' | 'coupons' | 'export' | 'delete'; segment: Segment };

const COLS = 8;

export default function AdminSegmentsManager() {
  const { accessToken, isAdmin, logout } = useAuth();
  // Changes and exports are ADMIN/SUPER_ADMIN; SUPPORT views.
  const canManage = isAdmin;
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 8000 : 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const authFailed = useCallback((err: unknown) => {
    if ((err as { status?: unknown } | null)?.status !== 401) return false;
    showToast('error', 'Your session has expired. Please sign in again.');
    logout();
    return true;
  }, [logout, showToast]);

  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    if (!accessToken) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const next = await adminSegmentService.getSegments(accessToken, controller.signal);
      if (!controller.signal.aborted) setSegments(next);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setSegments(null);
      setError(adminSegmentError(err, 'list'));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [accessToken, authFailed]);
  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !segments) return segments ?? [];
    return segments.filter((s) => [s.name, s.description, ...(s.couponCodes ?? [])].some((v) => v?.toLowerCase().includes(q)));
  }, [segments, search]);

  const largest = (segments ?? []).reduce<Segment | null>((best, s) => ((s.customerCount ?? 0) > (best?.customerCount ?? 0) ? s : best), null);
  const count = (test: (s: Segment) => boolean) => countText(segments?.filter(test).length);
  const stats = [
    { label: 'Total segments', value: countText(segments?.length) },
    { label: 'Largest segment', value: largest ? countText(largest.customerCount) : '—', hint: largest?.name },
    { label: 'With coupons', value: count((s) => Boolean(s.couponCodes?.length)) },
    { label: 'Empty now', value: count((s) => s.customerCount === 0) },
  ];

  const actionProps = { token: accessToken, onToast: showToast, onAuthError: authFailed };

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Customer segments</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Group customers by what they order and spend. Counts are live, and one customer can be in several segments.</p>
        </div>
        <div className="combo-page-actions">
          {canManage && <button type="button" className="btn primary" onClick={() => setDialog({ type: 'create' })}><Plus size={16} /> Create Segment</button>}
        </div>
      </div>

      {toast && <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}

      {!canManage && <div className="apo-readonly" role="note"><Eye size={13} /> View only: only ADMIN and SUPER_ADMIN can change or export segments.</div>}

      <div className="adm-sg-stats">
        {stats.map((s) => (
          <div key={s.label}>
            <span>{s.label}</span>
            {segments || error ? <b>{s.value}</b> : <i className="skeleton adm-gc-stat-skel" />}
            {s.hint && <small title={s.hint}>{s.hint}</small>}
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Segments{segments ? ` (${rows.length})` : ''}</h3>
          <div className="panel-actions combo-filters adm-gc-filters">
            <div className="combo-search">
              <Search size={14} aria-hidden="true" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or coupon" aria-label="Search segments" />
            </div>
            <button type="button" className="btn ghost small" onClick={() => void load()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh</button>
          </div>
        </div>
        {error ? (
          <div className="auth-error combo-page-error adm-gc-inset" role="alert">
            <span><AlertCircle size={14} /> {error}</span>
            <button type="button" className="btn ghost small" onClick={() => void load()}>Retry</button>
          </div>
        ) : (
          <div className="table-wrap" aria-busy={loading}>
            <table className="data-table combo-table adm-rw-table adm-sg-table">
              <thead>
                <tr><th>Segment</th><th>Description</th><th>Rules</th><th>Customers</th><th>Coupons</th><th>Created</th><th>Updated</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {!segments ? (
                  Array.from({ length: 5 }, (_, i) => <tr key={`s${i}`} aria-hidden="true">{Array.from({ length: COLS }, (__, j) => <td key={j}><span className="skeleton adm-sg-skel" /></td>)}</tr>)
                ) : rows.length === 0 ? (
                  <tr><td colSpan={COLS} className="muted combo-table-state">{segments.length ? 'No segments match this search.' : canManage ? 'No segments yet. Create one to group your customers.' : 'No segments yet.'}</td></tr>
                ) : rows.map((s) => {
                  const rules = describeRules(s).map((r) => `${r.label}: ${r.value}`).join(' · ') || 'Every customer';
                  return (
                    <tr key={s.segmentId} className={loading ? 'adm-ret-row-loading' : undefined}>
                      <td data-label="Segment" className="adm-sg-name">{s.name}</td>
                      <td data-label="Description" className="adm-sg-clip">{s.description || '—'}</td>
                      <td data-label="Rules" className="adm-sg-clip">{rules}</td>
                      <td data-label="Customers">
                        <button type="button" className="badge blue adm-sg-count-btn" onClick={() => setDialog({ type: 'customers', segment: s })} aria-label={`View ${typeof s.customerCount === 'number' ? customersText(s.customerCount) : 'customers'} in ${s.name}`}>
                          <Users size={12} aria-hidden="true" /> {countText(s.customerCount)}
                        </button>
                      </td>
                      <td data-label="Coupons">{s.couponCodes?.length ? s.couponCodes.join(', ') : '—'}</td>
                      <td data-label="Created" className="combo-table-small">{formatReturnDate(s.createdAt) || '—'}</td>
                      <td data-label="Updated" className="combo-table-small">{formatReturnDate(s.updatedAt) || '—'}</td>
                      <td data-label="Actions">
                        <AdminRowActions
                          view={{ onClick: () => setDialog({ type: 'details', segment: s }), ariaLabel: `View ${s.name}` }}
                          menuLabel={`More actions for ${s.name}`}
                          items={[
                            { label: 'Edit', icon: <Edit3 size={14} />, onClick: () => setDialog({ type: 'edit', segment: s }), hidden: !canManage },
                            { label: 'View customers', icon: <Users size={14} />, onClick: () => setDialog({ type: 'customers', segment: s }) },
                            { label: 'Manage coupons', icon: <TicketPercent size={14} />, onClick: () => setDialog({ type: 'coupons', segment: s }), hidden: !canManage },
                            { label: 'Export CSV', icon: <Download size={14} />, onClick: () => setDialog({ type: 'export', segment: s }), hidden: !canManage },
                            { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDialog({ type: 'delete', segment: s }), hidden: !canManage },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <SegmentBuilder
          segmentId={dialog.type === 'edit' ? dialog.segment.segmentId : null}
          token={accessToken}
          onAuthError={authFailed}
          onClose={closeDialog}
          onStale={() => void load()}
          onSaved={(saved, mode) => {
            closeDialog();
            setSearch('');
            const size = typeof saved?.customerCount === 'number' ? ` ${customersText(saved.customerCount)} in it now.` : '';
            showToast('success', `“${saved?.name ?? 'Segment'}” was ${mode === 'edit' ? 'saved' : 'created'}.${size}`);
            void load();
          }}
        />
      )}
      {dialog?.type === 'details' && (
        <SegmentDetails
          segmentId={dialog.segment.segmentId}
          canManage={canManage}
          {...actionProps}
          onClose={closeDialog}
          onEdit={(segment) => setDialog({ type: 'edit', segment })}
          onCustomers={(segment) => setDialog({ type: 'customers', segment })}
          onCoupons={(segment) => setDialog({ type: 'coupons', segment })}
        />
      )}
      {dialog?.type === 'customers' && <SegmentCustomersModal segment={dialog.segment} canExport={canManage} {...actionProps} onClose={closeDialog} />}
      {dialog?.type === 'coupons' && (
        <SegmentCouponsModal
          segmentId={dialog.segment.segmentId}
          {...actionProps}
          onClose={closeDialog}
          onSaved={(saved) => { closeDialog(); showToast('success', `Coupons for “${saved?.name ?? dialog.segment.name}” were saved.`); void load(); }}
        />
      )}
      {dialog?.type === 'export' && (
        <div className="modal-backdrop adm-ret-action-backdrop">
          <div className="confirm-box adm-gc-action" role="dialog" aria-modal="true" aria-labelledby="adm-sg-export-title">
            <h3 id="adm-sg-export-title">Export “{dialog.segment.name}”</h3>
            <SegmentExport segment={dialog.segment} {...actionProps} onDone={closeDialog} />
            <button data-modal-close type="button" className="btn ghost" onClick={closeDialog}><X size={14} /> Close</button>
          </div>
        </div>
      )}
      {dialog?.type === 'delete' && (
        <DeleteSegmentDialog
          segment={dialog.segment}
          token={accessToken}
          onAuthError={authFailed}
          onClose={closeDialog}
          onDeleted={(gone) => {
            closeDialog();
            setSegments((prev) => prev?.filter((s) => s.segmentId !== gone.segmentId) ?? prev);
            showToast('success', `“${gone.name}” was deleted.`);
            void load();
          }}
        />
      )}
    </>
  );
}
