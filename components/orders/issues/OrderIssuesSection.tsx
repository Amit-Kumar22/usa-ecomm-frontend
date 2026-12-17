'use client';

import React from 'react';
import {
  AlertCircle,
  ArrowRight,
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
  issueExchangeLabel,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
} from '../../../lib/issues';
import type { Issue } from '../../../types/issue.types';

interface OrderIssuesSectionProps {
  orderId: string;
}

/** What the decision means for the customer, shown under the status in the timeline. */
function decisionSummary(issue: Issue): string {
  switch (issue.status) {
    case 'EXCHANGE_APPROVED':
      return 'Exchange approved. Your new size will be packed and shipped to you.';
    case 'RESHIP_APPROVED':
      return 'Replacement approved. A new parcel will be shipped to you.';
    case 'REFUND_APPROVED':
      return 'Refund approved to your original payment method.';
    case 'REJECTED':
      return 'Report rejected. You can report these units again while the reporting window is open.';
    default:
      return '';
  }
}

function IssueItemRow({ item, issue }: { item: Issue['items'][number]; issue: Issue }) {
  const original = [item.variantName, item.sku ? `SKU ${item.sku}` : ''].filter(Boolean).join(' · ');
  const exchange = issueExchangeLabel(item.exchange);
  const showExchange = issue.type === 'SIZE_EXCHANGE' || Boolean(item.exchange);
  return (
    <li className={showExchange ? 'has-exchange' : undefined}>
      <div>
        <strong>{item.productName || 'Unknown product'}</strong>
        <span>
          {showExchange && <em>Ordered: </em>}
          {original || 'Variant details unavailable'}
        </span>
        {showExchange && (
          <span className="order-issue-item-exchange">
            <ArrowRight size={10} aria-hidden="true" />
            <em>{issue.status === 'EXCHANGE_APPROVED' ? 'Approved size: ' : 'Requested size: '}</em>
            {exchange
              ? <>{item.exchange?.variantName || exchange}{item.exchange?.sku && item.exchange?.variantName ? <> · SKU {item.exchange.sku}</> : null}</>
              : 'Not specified'}
          </span>
        )}
      </div>
      <b>×{item.quantity}</b>
    </li>
  );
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
          {decisionSummary(issue) && <span className="order-issue-timeline-note">{decisionSummary(issue)}</span>}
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
  const exchanges = issue.items.filter((item) => item.exchange);
  return (
    <article className={`order-issue-card is-${issue.status.toLowerCase().replace(/_/g, '-')}`}>
      <header className="order-issue-card-head">
        <div className="order-issue-card-summary">
          <h3>Problem report <span className="mono">#{issue.publicId || '—'}</span></h3>
          <span className={`badge ${issueTypeTone(issue.type)}`}>{issueTypeLabel(issue.type)}</span>
          <span className={`badge ${issueStatusTone(issue.status)}`}>{issueStatusLabel(issue.status)}</span>
        </div>
        <div className="order-issue-card-date order-issue-card-dates">
          <time dateTime={issue.createdAt || undefined}>Reported {formatDateTime(issue.createdAt)}</time>
          {issue.decidedAt && <time dateTime={issue.decidedAt}>Decided {formatDateTime(issue.decidedAt)}</time>}
        </div>
      </header>
      {issue.status === 'EXCHANGE_APPROVED' && exchanges.length > 0 && (
        <p className="order-issue-exchange-banner">
          <CheckCircle2 size={13} aria-hidden="true" />
          <span>
            Exchange approved:{' '}
            {exchanges.map((item, index) => (
              <React.Fragment key={`${item.variantId}-${index}`}>
                {index > 0 && '; '}
                {item.productName || 'Item'} {item.variantName ? `${item.variantName} ` : ''}→ <b>{item.exchange?.variantName || item.exchange?.sku || 'new size'}</b>
                {item.quantity > 1 ? ` ×${item.quantity}` : ''}
              </React.Fragment>
            ))}
          </span>
        </p>
      )}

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
                  <IssueItemRow item={item} issue={issue} key={`${item.variantId || item.sku || 'item'}-${index}`} />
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
