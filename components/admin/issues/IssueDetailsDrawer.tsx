'use client';

import React, { useEffect } from 'react';
import {
  AlertCircle,
  FileText,
  History,
  Image as ImageIcon,
  LifeBuoy,
  Package,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Undo2,
  UserCheck,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import IssuePhotoGallery from './IssuePhotoGallery';
import OrderTimeline from '../../orders/OrderTimeline';
import { useAdminOrderDetail } from '../../../hooks/use-admin-orders';
import {
  formatDateTime,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
} from '../../../lib/issues';
import type { AdminIssue, IssueAction } from '../../../types/issue.types';

interface IssueDetailsDrawerProps {
  issueId: string | null;
  issue: AdminIssue | null;
  loading: boolean;
  error: string;
  canDecide: boolean;
  escapeDisabled?: boolean;
  issues?: AdminIssue[];
  issuesLoading?: boolean;
  onSelect?: (issue: AdminIssue) => void;
  onClose: () => void;
  onReload: () => void;
  onAction: (issue: AdminIssue, action: IssueAction) => void;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

export default function IssueDetailsDrawer({
  issueId,
  issue,
  loading,
  error,
  canDecide,
  escapeDisabled = false,
  issues = [],
  issuesLoading = false,
  onSelect,
  onClose,
  onReload,
  onAction,
}: IssueDetailsDrawerProps) {
  useEffect(() => {
    if (!issueId || escapeDisabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [issueId, escapeDisabled, onClose]);

  const orderDetail = useAdminOrderDetail(issue?.orderId ?? null);

  if (!issueId) return null;

  const report = issue?.issue;
  const adminOrder = orderDetail.order;
  const open = report?.status === 'OPEN';
  const photoIds = report?.photoIds ?? [];
  const items = report?.items ?? [];

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer issue-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Issue details"
      >
        <header className="payment-drawer-head issue-drawer-head">
          <div className="issue-drawer-identity">
            <span className="issue-drawer-icon" aria-hidden="true"><LifeBuoy size={22} /></span>
            <div className="issue-drawer-title">
              <span className="payment-drawer-eyebrow">Customer Support</span>
              <h2>{issue?.orderNumber || 'Issue Report'}</h2>
              {report && (
                <div className="issue-drawer-tags">
                  <span className={`badge ${issueTypeTone(report.type)}`}>{issueTypeLabel(report.type)}</span>
                  <span className={`badge ${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</span>
                </div>
              )}
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="issue-master-layout">
          <aside className="issue-report-list" aria-label="Problem reports">
            <div className="issue-report-list-head">
              <span>Problem reports</span>
              <b>{issues.length}</b>
            </div>
            {issuesLoading ? (
              <div className="issue-report-list-empty">Loading reports...</div>
            ) : issues.length === 0 ? (
              <div className="issue-report-list-empty">No reports found.</div>
            ) : issues.map((entry) => {
              const report = entry.issue;
              const active = report.publicId === issueId;
              return (
                <button
                  type="button"
                  key={report.publicId}
                  className={`issue-report-card ${active ? 'is-active' : ''}`}
                  onClick={() => onSelect?.(entry)}
                >
                  <span className="issue-report-card-name">{entry.customerName || 'Customer'}</span>
                  <b>{entry.orderNumber || '—'}</b>
                  <span className="issue-report-card-meta">
                    {issueStatusLabel(report.status)} · {issueTypeLabel(report.type)}
                  </span>
                </button>
              );
            })}
          </aside>

          <div className="payment-drawer-body issue-detail-body">
          {loading && !issue ? (
            <div className="issue-drawer-loading">
              <span className="skeleton" style={{ width: 200, height: 16 }} />
              <span className="skeleton" style={{ width: '100%', height: 120 }} />
              <span className="skeleton" style={{ width: '100%', height: 150 }} />
              <span className="skeleton" style={{ width: '100%', height: 180 }} />
            </div>
          ) : error && !issue ? (
            <div className="issue-drawer-state">
              <div className="auth-error" style={{ textAlign: 'left' }}>
                <AlertCircle size={15} /> {error}
              </div>
              <button type="button" className="btn ghost small" onClick={onReload}>
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          ) : !issue || !report ? (
            <div className="issue-drawer-state">
              <p className="muted">The issue report could not be loaded.</p>
              <button type="button" className="btn ghost small" onClick={onReload}>
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="shipping-inline-warning">
                  <AlertCircle size={15} />
                  <span>{error}</span>
                  <button type="button" className="btn ghost small" onClick={onReload}>
                    <RefreshCw size={13} /> Retry
                  </button>
                </div>
              )}

              <section className="payment-section">
                <h4><ReceiptText size={15} /> Order Information</h4>
                <div className="payment-kv">
                  <Field label="Order Number">{issue.orderNumber || '—'}</Field>
                  <Field label="Order ID" mono>{issue.orderId || '—'}</Field>
                  <Field label="Issue ID" mono>{report.publicId || '—'}</Field>
                  <Field label="Order Status">{adminOrder?.order?.status || '—'}</Field>
                  <Field label="Payment Status">{adminOrder?.order?.paymentStatus || '—'}</Field>
                  <Field label="Placed">{formatDateTime(adminOrder?.order?.createdAt)}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><UserRound size={15} /> Customer Information</h4>
                <div className="payment-kv">
                  <Field label="Customer Name">{adminOrder?.customerName || issue.customerName || '—'}</Field>
                  <Field label="Email">{adminOrder?.customerEmail || issue.customerEmail || '—'}</Field>
                  <Field label="Customer ID" mono>{adminOrder?.customerId || issue.customerId || '—'}</Field>
                </div>
                {orderDetail.loading && !adminOrder && (
                  <p className="muted issue-customer-loading"><RefreshCw size={13} className="spin" /> Loading customer and order context…</p>
                )}
                {orderDetail.error && !adminOrder && (
                  <div className="shipping-inline-warning">
                    <AlertCircle size={14} />
                    <span>{orderDetail.error}</span>
                    <button type="button" className="btn ghost small" onClick={orderDetail.reload}>
                      <RefreshCw size={13} /> Retry
                    </button>
                  </div>
                )}
              </section>

              <section className="payment-section">
                <h4><FileText size={15} /> Issue Information</h4>
                <div className="payment-kv">
                  <Field label="Issue Type">
                    <span className={`badge ${issueTypeTone(report.type)}`}>{issueTypeLabel(report.type)}</span>
                  </Field>
                  <Field label="Reported Date">{formatDateTime(report.createdAt)}</Field>
                  <Field label="Current Status">
                    <span className={`badge ${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</span>
                  </Field>
                  <Field label="Reported Items">{items.length}</Field>
                </div>
                <div className="issue-description-block">
                  <span>Customer Description</span>
                  <p>{report.description || 'No description provided.'}</p>
                </div>
              </section>

              <section className="payment-section">
                <h4><Package size={15} /> Reported Products</h4>
                {items.length === 0 ? (
                  <div className="payment-empty small">
                    <b>No products listed</b>
                    <span>This report does not contain product line items.</span>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table issue-products-table">
                      <thead>
                        <tr>
                          <th>Product Name</th>
                          <th>Variant Name</th>
                          <th>SKU</th>
                          <th>Variant ID</th>
                          <th className="text-right">Quantity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, index) => (
                          <tr key={`${item.variantId || item.sku || item.productName}-${index}`}>
                            <td>{item.productName || '—'}</td>
                            <td>{item.variantName || '—'}</td>
                            <td><span className="mono">{item.sku || '—'}</span></td>
                            <td><span className="mono" title={item.variantId || undefined}>{item.variantId || '—'}</span></td>
                            <td className="text-right issue-qty">{item.quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="payment-section">
                <h4><ImageIcon size={15} /> Reported Photos <span className="payment-count">{photoIds.length}</span></h4>
                <IssuePhotoGallery issueId={report.publicId} photoIds={photoIds} />
              </section>

              <section className="payment-section">
                <h4><ShieldCheck size={15} /> Resolution Information</h4>
                <div className="payment-kv">
                  <Field label="Decision Status">
                    <span className={`badge ${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</span>
                  </Field>
                  <Field label="Decision Date">{formatDateTime(report.decidedAt)}</Field>
                  <Field label="Decided By">{issue.decidedBy || '—'}</Field>
                </div>
                <div className="issue-resolution-note">
                  <span><UserCheck size={13} /> Resolution Note</span>
                  <p>{report.resolutionNote || (open ? 'No decision has been made yet.' : 'No resolution note was provided.')}</p>
                </div>
              </section>

              <section className="payment-section">
                <h4><History size={15} /> Order Timeline</h4>
                <OrderTimeline entries={adminOrder?.history} />
              </section>

              <section className="payment-section">
                <h4><PackageCheck size={15} /> Available Actions</h4>
                {open && canDecide ? (
                  <div className="issue-action-grid">
                    <button
                      type="button"
                      className="issue-action-card is-refund"
                      onClick={() => onAction(issue, 'refund')}
                    >
                      <span className="issue-action-card-icon"><Undo2 size={18} /></span>
                      <span>
                        <b>Approve Refund</b>
                        <small>Issue a full or partial PayPal refund.</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="issue-action-card is-reship"
                      onClick={() => onAction(issue, 'reship')}
                    >
                      <span className="issue-action-card-icon"><PackageCheck size={18} /></span>
                      <span>
                        <b>Approve Reshipment</b>
                        <small>Send replacement items through the warehouse workflow.</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="issue-action-card is-reject"
                      onClick={() => onAction(issue, 'reject')}
                    >
                      <span className="issue-action-card-icon"><XCircle size={18} /></span>
                      <span>
                        <b>Reject Issue</b>
                        <small>Close the report with a customer-visible note.</small>
                      </span>
                    </button>
                  </div>
                ) : open ? (
                  <div className="issue-support-note">
                    <ShieldCheck size={17} />
                    <div>
                      <b>Read-only support access</b>
                      <span>Refund, reshipment, and rejection decisions require ADMIN or SUPER_ADMIN.</span>
                    </div>
                  </div>
                ) : (
                  <div className="issue-decided-note">
                    <ShieldCheck size={17} />
                    <div>
                      <b>Decision already recorded</b>
                      <span>This issue is {issueStatusLabel(report.status).toLowerCase()}. Decisions are final and no further actions are available.</span>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
