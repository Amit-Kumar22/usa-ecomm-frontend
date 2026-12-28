'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import IssuePhotoGallery from './IssuePhotoGallery';
import RefundLimitNotice from '../refunds/RefundLimitNotice';
import OrderTimeline from '../../orders/OrderTimeline';
import { useAdminOrderDetail } from '../../../hooks/use-admin-orders';
import { useIssueRefundable } from '../../../hooks/use-issues';
import { useRefundLimit } from '../../../hooks/use-refund-limit';
import { refundLimitError } from '../../../lib/refund-limit';
import { useStaffNames } from '../../../hooks/use-staff-names';
import { formatMoney } from '../../../lib/payments';
import {
  formatDateShort,
  formatDateTime,
  ISSUE_STATUS_TABS,
  issueActionsFor,
  issueSortNote,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  MAX_ISSUE_NOTE_LENGTH,
  parseRefundAmount,
  validateIssueNote,
} from '../../../lib/issues';
import type { AdminIssue, IssueAction, IssueStatusFilter } from '../../../types/issue.types';

/** Server-side page of the report list. */
export interface IssueListPaging {
  page: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (page: number) => void;
}

/** Values entered in the inline decision form; the confirmation popup starts from them. */
export interface IssueDecisionDraft {
  note: string;
  amount?: number;
}

const ACTION_LABELS: Record<IssueAction, string> = {
  refund: 'Approve refund',
  reship: 'Send replacement',
  exchange: 'Approve exchange',
  reject: 'Reject',
};

interface IssueDetailsDrawerProps {
  issueId: string | null;
  issue: AdminIssue | null;
  loading: boolean;
  error: string;
  canDecide: boolean;
  issues?: AdminIssue[];
  issuesLoading?: boolean;
  /** Status filter of the list, used to describe the backend sort order. */
  listStatus?: IssueStatusFilter;
  /** Report counts per status ('' = all), shown in the status filter. */
  statusCounts?: Record<string, number | undefined>;
  /** Switches the list's status filter; the page owns the routing. */
  onStatusChange?: (status: IssueStatusFilter) => void;
  paging?: IssueListPaging;
  onSelect?: (issue: AdminIssue) => void;
  onReload: () => void;
  onAction: (issue: AdminIssue, action: IssueAction, draft: IssueDecisionDraft) => void;
}

/** Problem reports: report list on the left, the selected report and its decision on the right. */
export default function IssueDetailsDrawer({
  issueId,
  issue,
  loading,
  error,
  canDecide,
  issues = [],
  issuesLoading = false,
  listStatus = null,
  statusCounts,
  onStatusChange,
  paging,
  onSelect,
  onReload,
  onAction,
}: IssueDetailsDrawerProps) {
  return (
    <div className="issue-board">
      <aside className="issue-board-list" aria-label="Problem reports">
        <div className="issue-board-list-head">
          {onStatusChange && (
            <select
              value={listStatus ?? ''}
              onChange={(event) => onStatusChange((event.target.value || null) as IssueStatusFilter)}
              aria-label="Filter by status"
            >
              {ISSUE_STATUS_TABS.map((tab) => {
                const count = statusCounts?.[tab.status ?? ''];
                const label = tab.status ? tab.label : 'All statuses';
                return (
                  <option value={tab.status ?? ''} key={tab.href}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              })}
            </select>
          )}
          <small>{issueSortNote(listStatus)}</small>
        </div>

        {issuesLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div className="issue-board-card is-loading" key={index}>
              <span className="skeleton" style={{ width: '70%', height: 11 }} />
              <span className="skeleton" style={{ width: '50%', height: 10 }} />
            </div>
          ))
        ) : issues.length === 0 ? (
          <div className="issue-board-empty">
            <b>No problem reports</b>
            <span>{listStatus ? 'Nothing with this status right now.' : 'Customers have not reported any problems.'}</span>
          </div>
        ) : issues.map((entry) => {
          const report = entry.issue;
          return (
            <button
              type="button"
              key={report.publicId}
              className={`issue-board-card ${report.publicId === issueId ? 'is-active' : ''}`}
              onClick={() => onSelect?.(entry)}
              aria-current={report.publicId === issueId ? 'true' : undefined}
            >
              <span className="issue-board-card-top">
                <b>{report.publicId} · {report.type}</b>
                <em className={`issue-status-text tone-${issueStatusTone(report.status)}`}>{report.status}</em>
              </span>
              <span className="issue-board-card-meta">
                {entry.orderNumber || '—'} · {formatDateShort(report.createdAt)}
              </span>
            </button>
          );
        })}

        {paging && paging.totalPages > 1 && (
          <nav className="issue-board-pager" aria-label="Report pages">
            <button
              type="button"
              className="icon-btn"
              disabled={paging.page <= 0 || issuesLoading}
              onClick={() => paging.onPageChange(paging.page - 1)}
              aria-label="Previous page of reports"
            >
              <ChevronLeft size={14} />
            </button>
            <span>Page {paging.page + 1} of {paging.totalPages} · {paging.totalElements}</span>
            <button
              type="button"
              className="icon-btn"
              disabled={paging.page + 1 >= paging.totalPages || issuesLoading}
              onClick={() => paging.onPageChange(paging.page + 1)}
              aria-label="Next page of reports"
            >
              <ChevronRight size={14} />
            </button>
          </nav>
        )}
      </aside>

      <section className="issue-board-detail" aria-live="polite">
        {!issueId ? (
          <div className="issue-board-empty">
            <b>{issuesLoading ? 'Loading reports…' : 'Select a report'}</b>
            <span>Its details, photos and decision appear here.</span>
          </div>
        ) : loading && !issue ? (
          <div className="issue-board-loading">
            <span className="skeleton" style={{ width: 220, height: 16 }} />
            <span className="skeleton" style={{ width: '70%', height: 11 }} />
            <span className="skeleton" style={{ width: '100%', height: 60 }} />
            <span className="skeleton" style={{ width: '100%', height: 140 }} />
          </div>
        ) : !issue ? (
          <div className="issue-board-empty">
            <div className="auth-error"><AlertCircle size={15} /> {error || 'The issue report could not be loaded.'}</div>
            <button type="button" className="btn ghost small" onClick={onReload}>
              <RefreshCw size={13} /> Try again
            </button>
          </div>
        ) : (
          <IssueDetail
            key={issue.issue.publicId}
            issue={issue}
            error={error}
            canDecide={canDecide}
            onReload={onReload}
            onAction={onAction}
          />
        )}
      </section>
    </div>
  );
}

function IssueDetail({
  issue,
  error,
  canDecide,
  onReload,
  onAction,
}: {
  issue: AdminIssue;
  error: string;
  canDecide: boolean;
  onReload: () => void;
  onAction: (issue: AdminIssue, action: IssueAction, draft: IssueDecisionDraft) => void;
}) {
  const report = issue.issue;
  const items = report.items ?? [];
  const open = report.status === 'OPEN';
  const allActions = canDecide ? issueActionsFor(report) : [];
  const canRefund = open && allActions.includes('refund');
  const roleLimit = useRefundLimit(canRefund);
  // Without refund permission only the other decisions are offered.
  const actions = roleLimit.status === 'denied' ? allActions.filter((action) => action !== 'refund') : allActions;
  const orderDetail = useAdminOrderDetail(issue.orderId || null);
  const staffName = useStaffNames([issue.decidedBy]);
  const adminOrder = orderDetail.order;
  const customer = adminOrder?.customerName || issue.customerName;
  const refundable = useIssueRefundable(open && actions.includes('refund') ? issue : null);

  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [amountError, setAmountError] = useState('');
  const [noteError, setNoteError] = useState('');
  const typedAmount = parseRefundAmount(amount).amount;
  const limitError = refundLimitError(typedAmount === undefined ? null : Math.round(typedAmount * 100), refundable.currency, roleLimit.limit);
  const amountMessage = amountError || limitError;

  useEffect(() => {
    setAmount('');
    setNote('');
    setAmountError('');
    setNoteError('');
  }, [report.publicId, report.status]);

  const money = (minor: number) => formatMoney({
    amount: (minor / 100).toFixed(2),
    amountMinor: minor,
    currency: refundable.currency,
  });

  const decide = (action: IssueAction) => {
    const nextNoteError = validateIssueNote(note) ?? '';
    let nextAmountError = '';
    let refundAmount: number | undefined;
    if (action === 'refund') {
      if (roleLimit.status !== 'ready') return;
      const parsed = parseRefundAmount(amount);
      refundAmount = parsed.amount;
      if (parsed.error) nextAmountError = parsed.error;
      else if (refundable.remainingMinor !== null && refundable.remainingMinor <= 0) {
        nextAmountError = 'Nothing is left to refund on this order.';
      } else if (
        refundAmount !== undefined
        && refundable.remainingMinor !== null
        && Math.round(refundAmount * 100) > refundable.remainingMinor
      ) {
        nextAmountError = `The most that can still be refunded is ${money(refundable.remainingMinor)}.`;
      } else nextAmountError = limitError;
    }
    setNoteError(nextNoteError);
    setAmountError(nextAmountError);
    if (nextNoteError || nextAmountError) return;
    onAction(issue, action, { note: note.trim(), amount: refundAmount });
  };

  return (
    <article className="issue-detail-card">
      <header className="issue-detail-head">
        <h2>{report.publicId} · {report.type}</h2>
        <em className={`issue-status-text tone-${issueStatusTone(report.status)}`}>{report.status}</em>
      </header>

      <p className="issue-detail-meta">
        Order{' '}
        {issue.orderId ? (
          <Link href={`/admin/orders/${encodeURIComponent(issue.orderId)}`}>{issue.orderNumber || issue.orderId}</Link>
        ) : (issue.orderNumber || '—')}
        {customer ? ` · ${customer}` : ''}
        {adminOrder?.deliveredAt ? ` · delivered ${formatDateShort(adminOrder.deliveredAt)}` : ''}
        {` · reported ${formatDateShort(report.createdAt)}`}
      </p>
      <p className="issue-detail-ids">
        Issue <span className="mono">{report.publicId}</span> · Order ID <span className="mono">{issue.orderId || '—'}</span>
        {' · '}{issueTypeLabel(report.type)}
      </p>

      {error && (
        <div className="shipping-inline-warning">
          <AlertCircle size={14} />
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={onReload}>
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      <div className="issue-detail-section">
        <b className="issue-detail-label">Items:</b>
        {items.length === 0 ? (
          <span className="muted"> No products listed.</span>
        ) : (
          <ul className="issue-detail-items">
            {items.map((item, index) => (
              <li key={`${item.variantId || item.sku}-${index}`}>
                <span>
                  {item.productName || 'Unknown product'}
                  {item.variantName ? ` ${item.variantName}` : ''} × {item.quantity}
                </span>
                <small>
                  SKU <span className="mono">{item.sku || '—'}</span>
                  {item.variantId ? <> · Variant <span className="mono">{item.variantId}</span></> : null}
                </small>
                {item.exchange && (
                  <small className="issue-detail-exchange">
                    <ArrowRight size={11} aria-hidden="true" /> Exchange for <b>{item.exchange.variantName || '—'}</b>
                    {item.exchange.sku ? <> · SKU <span className="mono">{item.exchange.sku}</span></> : null}
                    {item.exchange.variantId ? <> · Variant <span className="mono">{item.exchange.variantId}</span></> : null}
                  </small>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <blockquote className="issue-detail-quote">
        {report.description ? `“${report.description}”` : 'No description provided.'}
      </blockquote>

      {report.photoIds.length > 0 && (
        <div className="issue-detail-photos">
          <IssuePhotoGallery issueId={report.publicId} photoIds={report.photoIds} compact />
        </div>
      )}

      <div className="issue-detail-decision">
        <h3>Decision</h3>
        {!open ? (
          <div className="issue-detail-resolution">
            <p>
              <em className={`issue-status-text tone-${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</em>
              {' · '}{formatDateTime(report.decidedAt)}{issue.decidedBy ? ` · by ${staffName(issue.decidedBy) ?? 'Loading…'}` : ''}
            </p>
            <span className="issue-detail-label">Message to customer</span>
            <p className="issue-detail-note">{report.resolutionNote || 'No resolution note was provided.'}</p>
            <small className="muted">Decisions are final; no further action is available.</small>
          </div>
        ) : allActions.length === 0 ? (
          <p className="muted issue-detail-readonly">
            Waiting for a decision. Decisions can be made by Admin, Super Admin and Support.
          </p>
        ) : (
          <>
            {canRefund && <RefundLimitNotice state={roleLimit} />}
            {actions.includes('refund') && (
              <label className={`issue-detail-field ${amountMessage ? 'has-error' : ''}`}>
                <span>Refund amount ({refundable.currency})</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  max={refundable.remainingMinor ? (refundable.remainingMinor / 100).toFixed(2) : undefined}
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setAmountError('');
                  }}
                  placeholder="0.00"
                />
                <small className={amountMessage ? 'shipping-field-error' : 'muted'}>
                  {amountMessage || (refundable.loading
                    ? 'Checking the refundable balance…'
                    : refundable.remainingMinor !== null
                      ? <>Refundable on this order: <b>{money(refundable.remainingMinor)}</b>{' '}
                        {refundable.remainingMinor > 0 && (
                          <button
                            type="button"
                            className="issue-refund-full"
                            onClick={() => setAmount((refundable.remainingMinor! / 100).toFixed(2))}
                          >
                            Use full amount
                          </button>
                        )}
                      </>
                      : 'Only needed for a refund. The server checks the refundable limit.')}
                </small>
              </label>
            )}

            <label className={`issue-detail-field ${noteError ? 'has-error' : ''}`}>
              <span>Message to customer</span>
              <textarea
                rows={3}
                maxLength={MAX_ISSUE_NOTE_LENGTH}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError('');
                }}
                placeholder={report.type === 'SIZE_EXCHANGE'
                  ? 'Sorry about the fit. Your new size is on its way; please return the original item…'
                  : 'Sorry about that! We have refunded the damaged pack.'}
              />
              <small className={noteError ? 'shipping-field-error' : 'muted'}>
                {noteError || `${note.length}/${MAX_ISSUE_NOTE_LENGTH} · The customer sees this message.`}
              </small>
            </label>

            {refundable.pendingRefund && (
              <p className="issue-detail-warning">A refund on this order is still waiting for PayPal.</p>
            )}

            <div className="issue-detail-actions">
              {actions.map((action, index) => (
                <button
                  type="button"
                  key={action}
                  className={`btn ${index === 0 ? 'primary' : 'ghost'} issue-decision-btn`}
                  onClick={() => decide(action)}
                  disabled={action === 'refund' && roleLimit.status !== 'ready'}
                >
                  {ACTION_LABELS[action]}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <details className="issue-detail-timeline">
        <summary>Order timeline</summary>
        {orderDetail.loading && !adminOrder ? (
          <p className="muted">Loading…</p>
        ) : (
          <OrderTimeline entries={adminOrder?.history} />
        )}
      </details>
    </article>
  );
}
