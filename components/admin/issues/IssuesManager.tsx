'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import IssueFilters from './IssueFilters';
import IssueStatusTabs from './IssueStatusTabs';
import IssueDetailsDrawer from './IssueDetailsDrawer';
import IssueRefundModal from './IssueRefundModal';
import IssueReshipModal from './IssueReshipModal';
import IssueRejectModal from './IssueRejectModal';
import { useAuth } from '../../../context/AuthContext';
import {
  useIssueDetail,
  useIssues,
  useIssueSummary,
} from '../../../hooks/use-issues';
import type { AdminIssue, IssueAction, IssueFilterValues, IssueStatus } from '../../../types/issue.types';

const EMPTY_FILTERS: IssueFilterValues = { from: '', search: '', to: '', type: '' };

function hasActiveFilters(filters: IssueFilterValues): boolean {
  return Boolean(filters.search.trim() || filters.type || filters.from || filters.to);
}

interface IssuesManagerProps {
  initialStatus: IssueStatus | null;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

interface ActionTarget {
  issue: AdminIssue;
  action: IssueAction;
}

export default function IssuesManager({ initialStatus }: IssuesManagerProps) {
  const { isAdmin, accessToken } = useAuth();
  const canDecide = isAdmin;

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
  const [filterDraft, setFilterDraft] = useState<IssueFilterValues>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<IssueFilterValues>(EMPTY_FILTERS);

  const filtersActive = useMemo(() => hasActiveFilters(filters), [filters]);
  const { data, loading, error, limited } = useIssues(initialStatus, page, size, refreshKey, filters);
  const { summary, loading: summaryLoading, error: summaryError } = useIssueSummary(refreshKey);
  const detail = useIssueDetail(selectedId, refreshKey);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    setPage(0);
  }, [initialStatus]);

  useEffect(() => {
    if (loading) return;
    if (data.totalPages === 0) {
      if (page !== 0) setPage(0);
      return;
    }
    if (page >= data.totalPages) setPage(data.totalPages - 1);
  }, [loading, data.totalPages, page]);

  useEffect(() => {
    if (loading) return;
    if (!selectedId && data.content.length > 0) {
      setSelectedId(data.content[0].issue.publicId);
    } else if (selectedId && data.content.length > 0 && !data.content.some((entry) => entry.issue.publicId === selectedId)) {
      setSelectedId(data.content[0].issue.publicId);
    }
  }, [loading, data.content, selectedId]);

  const refresh = () => setRefreshKey((key) => key + 1);

  const handleResolved = useCallback((_updated: AdminIssue, message: string) => {
    setActionTarget(null);
    showToast('success', message);
    setRefreshKey((key) => key + 1);
  }, [showToast]);

  const openAction = (issue: AdminIssue, action: IssueAction) => {
    if (!canDecide || issue.issue.status !== 'OPEN') return;
    setActionTarget({ issue, action });
  };

  const applyFilters = () => {
    setPage(0);
    setFilters({ ...filterDraft });
  };

  const clearFilters = () => {
    setFilterDraft({ ...EMPTY_FILTERS });
    setFilters({ ...EMPTY_FILTERS });
    setPage(0);
  };

  return (
    <>
      <div className="issues-page-head">
        <div>
          <span className="issues-eyebrow">Customer Support</span>
          <h1 className="page-title">Issues</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Review customer-reported order problems, inspect evidence, and record final resolutions.
          </p>
        </div>
        <div className="issues-page-actions">
          <Link href="/admin/orders" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Orders
          </Link>
          <button type="button" className="btn ghost small" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      <IssueStatusTabs
        status={initialStatus}
        counts={summary}
        loading={summaryLoading}
        summaryError={summaryError}
      />

      <IssueFilters
        values={filterDraft}
        onChange={setFilterDraft}
        onSubmit={applyFilters}
        onClear={clearFilters}
        hasActiveFilters={filtersActive}
        loading={loading}
      />

      {limited && (
        <div className="shipping-inline-warning issues-scan-warning">
          <AlertCircle size={15} />
          <span>This filter matches a very large report set. Only the first {50 * 100} reports were scanned.</span>
        </div>
      )}

      {error && (
        <div className="auth-error issues-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={refresh}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <IssueDetailsDrawer
        issueId={selectedId}
        issue={detail.issue}
        loading={detail.loading}
        error={detail.error}
        canDecide={canDecide}
        issues={data.content}
        issuesLoading={loading}
        onSelect={(issue) => setSelectedId(issue.issue.publicId)}
        escapeDisabled={actionTarget !== null}
        onClose={() => setSelectedId(null)}
        onReload={detail.reload}
        onAction={openAction}
      />

      <IssueRefundModal
        issue={actionTarget?.action === 'refund' ? actionTarget.issue : null}
        token={accessToken}
        onClose={() => setActionTarget(null)}
        onResolved={handleResolved}
      />
      <IssueReshipModal
        issue={actionTarget?.action === 'reship' ? actionTarget.issue : null}
        token={accessToken}
        onClose={() => setActionTarget(null)}
        onResolved={handleResolved}
      />
      <IssueRejectModal
        issue={actionTarget?.action === 'reject' ? actionTarget.issue : null}
        token={accessToken}
        onClose={() => setActionTarget(null)}
        onResolved={handleResolved}
      />

      {toast && (
        <div className={`toast ${toast.type} issue-toast`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}
