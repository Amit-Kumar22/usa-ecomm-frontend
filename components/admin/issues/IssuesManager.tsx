'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import IssueDetailsDrawer, { type IssueDecisionDraft } from './IssueDetailsDrawer';
import IssueRefundModal from './IssueRefundModal';
import IssueReshipModal from './IssueReshipModal';
import IssueExchangeModal from './IssueExchangeModal';
import IssueRejectModal from './IssueRejectModal';
import { useAuth } from '../../../context/AuthContext';
import { useIssueDetail, useIssues, useIssueSummary } from '../../../hooks/use-issues';
import { canDecideIssues, canTakeIssueAction, ISSUE_STATUS_TABS } from '../../../lib/issues';
import type { AdminIssue, IssueAction, IssueStatus } from '../../../types/issue.types';

const PAGE_SIZE = 20;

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
  draft: IssueDecisionDraft;
}

/** Admin "Problem reports": report list beside the selected report and its decision. */
export default function IssuesManager({ initialStatus }: IssuesManagerProps) {
  const { isAdmin, accessToken, user } = useAuth();
  const router = useRouter();
  // ADMIN, SUPER_ADMIN and SUPPORT can all record decisions (the API enforces the same rule).
  const canDecide = isAdmin || canDecideIssues(user?.role);

  const [page, setPage] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);

  const { data, loading, error } = useIssues(initialStatus, page, PAGE_SIZE, refreshKey);
  const { summary, loading: summaryLoading } = useIssueSummary(refreshKey);
  const detail = useIssueDetail(selectedId, refreshKey);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    setPage(0);
    setSelectedId(null);
  }, [initialStatus]);

  useEffect(() => {
    if (loading) return;
    if (data.totalPages === 0) {
      if (page !== 0) setPage(0);
      return;
    }
    if (page >= data.totalPages) setPage(data.totalPages - 1);
  }, [loading, data.totalPages, page]);

  // Keep a report selected: the first one on the page until the admin picks another.
  // A report that leaves the list after a decision stays shown with its new status.
  useEffect(() => {
    if (loading || selectedId || data.content.length === 0) return;
    setSelectedId(data.content[0].issue.publicId);
  }, [loading, data.content, selectedId]);

  const statusCounts = useMemo<Record<string, number | undefined>>(() => (summaryLoading ? {} : {
    '': summary.total,
    OPEN: summary.open,
    REFUND_APPROVED: summary.refundApproved,
    RESHIP_APPROVED: summary.reshipApproved,
    EXCHANGE_APPROVED: summary.exchangeApproved,
    REJECTED: summary.rejected,
  }), [summary, summaryLoading]);

  const refresh = () => setRefreshKey((key) => key + 1);

  const handleResolved = useCallback((_updated: AdminIssue, message: string) => {
    setActionTarget(null);
    showToast('success', message);
    setRefreshKey((key) => key + 1);
  }, [showToast]);

  /** The report was decided elsewhere meanwhile: reload list, counts and details. */
  const handleStale = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  const openAction = (issue: AdminIssue, action: IssueAction, draft: IssueDecisionDraft) => {
    // Only decisions the backend accepts for this report's status and type
    // (SIZE_EXCHANGE uses /exchange and never /reship).
    if (!canDecide || !canTakeIssueAction(issue.issue, action)) return;
    setActionTarget({ issue, action, draft });
  };

  const modalProps = (action: IssueAction) => ({
    issue: actionTarget?.action === action ? actionTarget.issue : null,
    draft: actionTarget?.action === action ? actionTarget.draft : null,
    token: accessToken,
    onClose: () => setActionTarget(null),
    onResolved: handleResolved,
    onStale: handleStale,
  });

  return (
    <>
      <div className="admin-page-head issues-board-head">
        <h1 className="page-title">Problem reports</h1>
        <span className="issues-board-head-note">
          {canDecide ? 'Admin and Support can decide' : 'View only · Admin and Support can decide'}
        </span>
        <button type="button" className="btn ghost small" onClick={refresh} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      </div>

      {error && (
        <div className="auth-error issues-error" role="alert">
          <AlertCircle size={15} />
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
        listStatus={initialStatus}
        statusCounts={statusCounts}
        onStatusChange={(status) => {
          // Each status has its own route (/admin/issues/open, …/exchange-approved, …).
          const tab = ISSUE_STATUS_TABS.find((entry) => entry.status === status);
          if (tab && status !== initialStatus) router.push(tab.href);
        }}
        paging={{
          page: data.page,
          totalPages: data.totalPages,
          totalElements: data.totalElements,
          onPageChange: (next) => setPage(Math.max(0, next)),
        }}
        onSelect={(issue) => setSelectedId(issue.issue.publicId)}
        onReload={detail.reload}
        onAction={openAction}
      />

      <IssueRefundModal {...modalProps('refund')} />
      <IssueReshipModal {...modalProps('reship')} />
      <IssueExchangeModal {...modalProps('exchange')} />
      <IssueRejectModal {...modalProps('reject')} />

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
