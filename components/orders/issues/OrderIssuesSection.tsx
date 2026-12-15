'use client';

import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LifeBuoy,
  MessageSquareText,
  Package,
  RefreshCw,
} from 'lucide-react';
import OrderIssuePhotoGallery from './OrderIssuePhotoGallery';
import { useOrderIssues } from '../../../hooks/use-order-issues';
import {
  formatDateTime,
  issueStatusLabel,
  issueStatusTone,
} from '../../../lib/issues';
import type { Issue } from '../../../types/issue.types';

interface OrderIssuesSectionProps {
  orderId: string;
}

function IssueTimeline({ issue }: { issue: Issue }) {
  const decided = Boolean(issue.decidedAt);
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
          <strong>{issue.status === 'OPEN' ? 'Awaiting review' : issueStatusLabel(issue.status)}</strong>
          <time>
            {issue.decidedAt
              ? `Decision date: ${formatDateTime(issue.decidedAt)}`
              : issue.status === 'OPEN' ? 'Decision pending' : 'Decision date not provided'}
          </time>
        </div>
      </li>
    </ol>
  );
}

function IssueCard({ issue, orderId }: { issue: Issue; orderId: string }) {
  return (
    <article className="order-issue-card">
      <header className="order-issue-card-head">
        <div className="order-issue-card-summary">
          <h3>Problem report <span className="mono">#{issue.publicId || '—'}</span></h3>
          <span className={`badge ${issueStatusTone(issue.status)}`}>{issueStatusLabel(issue.status)}</span>
        </div>
        <time className="order-issue-card-date">{formatDateTime(issue.createdAt)}</time>
      </header>

      <p className="order-issue-summary-line">{issue.description || issue.resolutionNote || 'Report submitted.'}</p>
      {issue.resolutionNote && issue.description && (
        <p className="order-issue-resolution-line">{issue.resolutionNote}</p>
      )}
      <details className="order-issue-details">
        <summary>View report details</summary>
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
      </details>
    </article>
  );
}

export default function OrderIssuesSection({ orderId }: OrderIssuesSectionProps) {
  const { issues, loading, error, reload } = useOrderIssues(orderId);

  if (loading && issues.length === 0) {
    return <p className="order-issue-loading" role="status">Loading issue reports…</p>;
  }

  if (issues.length === 0 && !error) return null;

  return (
    <section className="account-card orders-section order-issues-section">
      {error && (
        <div className="order-issue-error">
          <div className="auth-error" role="alert"><AlertCircle size={15} /> {error}</div>
          <button className="btn outline" type="button" onClick={reload} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'orders-spinning' : ''} /> Try again
          </button>
        </div>
      )}
      <div className="order-issue-list">
        {issues.map((issue) => (
          <IssueCard issue={issue} orderId={orderId} key={issue.publicId} />
        ))}
      </div>
    </section>
  );
}
