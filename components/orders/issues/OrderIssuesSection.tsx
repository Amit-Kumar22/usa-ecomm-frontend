'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  MessageSquareText,
  Package,
  Plus,
  RefreshCw,
} from 'lucide-react';
import OrderIssuePhotoGallery from './OrderIssuePhotoGallery';
import ReportIssueModal from './ReportIssueModal';
import { useOrderIssues } from '../../../hooks/use-order-issues';
import {
  formatDateTime,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
  issueUnitCount,
} from '../../../lib/issues';
import type { Issue } from '../../../types/issue.types';
import type { OrderItem } from '../../../types/order.types';

interface OrderIssuesSectionProps {
  items: OrderItem[];
  orderId: string;
  reportIssuesUntil?: string | null;
}

function reportingDeadline(value?: string | null): { canReport: boolean; label: string } {
  if (!value) return { canReport: false, label: 'Issue reporting is not available for this order.' };
  const deadline = new Date(value);
  if (Number.isNaN(deadline.getTime())) {
    return { canReport: false, label: 'The issue reporting deadline is unavailable.' };
  }
  if (deadline.getTime() <= Date.now()) {
    return {
      canReport: false,
      label: `The reporting window closed on ${formatDateTime(value)}.`,
    };
  }
  return {
    canReport: true,
    label: `You can report an issue until ${formatDateTime(value)}.`,
  };
}

function IssueTimeline({ issue }: { issue: Issue }) {
  const decided = Boolean(issue.decidedAt) || issue.status !== 'OPEN';
  return (
    <ol className="order-issue-timeline">
      <li className="is-complete">
        <span className="order-issue-timeline-dot"><CheckCircle2 size={13} /></span>
        <div>
          <strong>Report submitted</strong>
          <time>{formatDateTime(issue.createdAt)}</time>
        </div>
      </li>
      <li className={decided ? 'is-complete' : 'is-pending'}>
        <span className="order-issue-timeline-dot">
          {decided ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
        </span>
        <div>
          <strong>{decided ? issueStatusLabel(issue.status) : 'Awaiting review'}</strong>
          <time>{decided && issue.decidedAt ? formatDateTime(issue.decidedAt) : 'Our support team will update this report.'}</time>
        </div>
      </li>
    </ol>
  );
}

function IssueCard({ issue, orderId }: { issue: Issue; orderId: string }) {
  return (
    <article className="order-issue-card">
      <header className="order-issue-card-head">
        <div>
          <div className="order-issue-card-tags">
            <span className={`badge ${issueTypeTone(issue.type)}`}>{issueTypeLabel(issue.type)}</span>
            <span className={`badge ${issueStatusTone(issue.status)}`}>{issueStatusLabel(issue.status)}</span>
          </div>
          <h3>{issueTypeLabel(issue.type)} report</h3>
          <p className="order-issue-muted">
            Issue ID <span className="mono">{issue.publicId || '—'}</span>
            <span aria-hidden="true"> · </span>
            {issueUnitCount(issue)} unit{issueUnitCount(issue) === 1 ? '' : 's'}
          </p>
        </div>
        <time className="order-issue-card-date">{formatDateTime(issue.createdAt)}</time>
      </header>

      <div className="order-issue-card-body">
        <section className="order-issue-card-section">
          <h4><Package size={15} /> Reported products</h4>
          {issue.items.length ? (
            <ul className="order-issue-product-summary">
              {issue.items.map((item, index) => (
                <li key={`${item.variantId || item.sku || 'item'}-${index}`}>
                  <div>
                    <strong>{item.productName || 'Unknown product'}</strong>
                    <span>{[item.variantName, item.sku].filter(Boolean).join(' · ') || 'Variant details unavailable'}</span>
                  </div>
                  <b>×{item.quantity}</b>
                </li>
              ))}
            </ul>
          ) : <p className="order-issue-muted">No product line items were listed.</p>}
        </section>

        <section className="order-issue-card-section">
          <h4><MessageSquareText size={15} /> Your description</h4>
          <p className="order-issue-description">{issue.description || 'No description was provided.'}</p>
        </section>

        {issue.photoIds.length > 0 && (
          <section className="order-issue-card-section">
            <h4>Attached photos</h4>
            <OrderIssuePhotoGallery orderId={orderId} photoIds={issue.photoIds} />
          </section>
        )}

        {issue.resolutionNote && (
          <section className="order-issue-card-section order-issue-resolution">
            <h4><LifeBuoy size={15} /> Resolution note</h4>
            <p>{issue.resolutionNote}</p>
          </section>
        )}

        <IssueTimeline issue={issue} />
      </div>
    </article>
  );
}

export default function OrderIssuesSection({
  items,
  orderId,
  reportIssuesUntil,
}: OrderIssuesSectionProps) {
  const { issues, loading, error, reload } = useOrderIssues(orderId);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const deadline = reportingDeadline(reportIssuesUntil);
  const reportButtonDisabled = loading || Boolean(error) || !deadline.canReport;

  function handleCreated(issue: Issue) {
    setReportOpen(false);
    setNotice(`Your ${issueTypeLabel(issue.type).toLowerCase()} report was submitted. Our support team will review it and update the status here.`);
    reload();
  }

  return (
    <section className="account-card orders-section order-issues-section">
      <div className="order-issues-head">
        <div className="order-issues-heading">
          <span className="orders-section-icon"><LifeBuoy size={18} /></span>
          <div>
            <h2>Issue reports</h2>
            <p className="order-issue-muted">
              {loading ? 'Loading your reports…' : `${issues.length} report${issues.length === 1 ? '' : 's'} for this order`}
            </p>
          </div>
        </div>
        <div className="order-issues-actions">
          <button className="btn outline" type="button" onClick={reload} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'orders-spinning' : ''} /> Refresh
          </button>
          <button
            className="btn primary"
            type="button"
            onClick={() => { setNotice(''); setReportOpen(true); }}
            disabled={reportButtonDisabled}
            title={!deadline.canReport ? deadline.label : undefined}
          >
            <Plus size={16} /> Report an issue
          </button>
        </div>
      </div>

      <div className={`order-issue-deadline ${deadline.canReport ? 'is-open' : 'is-closed'}`}>
        {deadline.canReport ? <Clock3 size={15} /> : <AlertCircle size={15} />}
        <span>{deadline.label}</span>
      </div>

      {notice && (
        <div className="orders-success-note" role="status">
          <CheckCircle2 size={17} /> {notice}
        </div>
      )}

      {loading && issues.length === 0 ? (
        <div className="order-issue-skeletons" aria-live="polite">
          <span className="skeleton" style={{ width: '100%', height: 160 }} />
          <span className="skeleton" style={{ width: '100%', height: 160 }} />
        </div>
      ) : error ? (
        <div className="order-issue-error">
          <div className="auth-error" role="alert"><AlertCircle size={15} /> {error}</div>
          <button className="btn outline" type="button" onClick={reload}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      ) : issues.length === 0 ? (
        <div className="order-issue-empty">
          <span className="order-issue-empty-icon"><LifeBuoy size={23} /></span>
          <h3>No issues reported</h3>
          <p>If something is wrong with this order, report it here while the reporting window is open.</p>
        </div>
      ) : (
        <div className="order-issue-list">
          {issues.map((issue) => (
            <IssueCard issue={issue} orderId={orderId} key={issue.publicId} />
          ))}
        </div>
      )}

      {reportOpen && deadline.canReport && (
        <ReportIssueModal
          issues={issues}
          items={items}
          orderId={orderId}
          onClose={() => setReportOpen(false)}
          onCreated={handleCreated}
        />
      )}
    </section>
  );
}
