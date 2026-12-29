'use client';

import React, { useEffect, useState } from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { adminSegmentError, countText } from '../../../lib/admin-segments';
import type { Segment, SegmentCustomerPage } from '../../../types/admin-segment.types';
import SegmentCustomersTable from './SegmentCustomersTable';
import SegmentExport, { type SegmentActionProps } from './SegmentExport';

export default function SegmentCustomersModal({ segment, canExport, token, onToast, onAuthError, onClose }: SegmentActionProps & { segment: Segment; canExport: boolean; onClose: () => void }) {
  const [query, setQuery] = useState({ page: 0, size: 20 });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<SegmentCustomerPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { segmentId } = segment;

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    adminSegmentService.getSegmentCustomers(segmentId, query, token, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res);
        setLoading(false);
        // Membership is live: the last page can disappear while it is open.
        if (query.page > 0 && query.page >= res.totalPages) setQuery((prev) => ({ ...prev, page: Math.max(0, res.totalPages - 1) }));
      })
      .catch((err) => {
        if (controller.signal.aborted || onAuthError(err)) return;
        setData(null);
        setLoading(false);
        setError(adminSegmentError(err, 'customers'));
      });
    return () => controller.abort();
  }, [segmentId, query, token, attempt, onAuthError]);

  const pages = data?.totalPages ?? 0;
  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sg-modal adm-sg-wide" role="dialog" aria-modal="true" aria-labelledby="adm-sg-customers-title">
        <div className="combo-modal-head">
          <h3 id="adm-sg-customers-title">{segment.name}: customers{data ? ` (${countText(data.totalElements)})` : ''}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {error ? (
            <div className="combo-modal-state">
              <div className="auth-error" role="alert">{error}</div>
              <button type="button" className="btn ghost small" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
            </div>
          ) : (
            <>
              <SegmentCustomersTable rows={data?.content ?? []} loading={loading} emptyText="No customers match this segment now." />
              <div className="combo-pager">
                <div><PageSummary loading={loading} total={data?.totalElements ?? 0}>Showing page <b>{pages === 0 ? 0 : query.page + 1}</b> of <b>{pages}</b></PageSummary></div>
                <div className="combo-pager-controls">
                  <select value={query.size} onChange={(e) => setQuery({ page: 0, size: Number(e.target.value) })} aria-label="Rows per page">
                    {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
                  </select>
                  <button type="button" className="btn ghost small" disabled={query.page <= 0 || loading} onClick={() => setQuery((prev) => ({ ...prev, page: prev.page - 1 }))}><ChevronLeft size={14} /> Prev</button>
                  <button type="button" className="btn ghost small" disabled={query.page + 1 >= pages || loading} onClick={() => setQuery((prev) => ({ ...prev, page: prev.page + 1 }))}>Next <ChevronRight size={14} /></button>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="combo-modal-foot adm-sg-foot">
          {canExport && <SegmentExport segment={segment} token={token} onToast={onToast} onAuthError={onAuthError} />}
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
