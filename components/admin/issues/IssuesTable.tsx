'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquare,
  PackageCheck,
  Undo2,
  XCircle,
} from 'lucide-react';
import {
  formatDateShort,
  formatDateTime,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
  issueUnitCount,
  shortId,
} from '../../../lib/issues';
import type { AdminIssue, IssueAction } from '../../../types/issue.types';

const COLUMN_COUNT = 11;

interface IssuesTableProps {
  issues: AdminIssue[];
  loading: boolean;
  canDecide: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (issue: AdminIssue) => void;
  onAction: (issue: AdminIssue, action: IssueAction) => void;
}

function ProductsCell({ issue }: { issue: AdminIssue }) {
  const items = issue.issue.items ?? [];
  if (items.length === 0) return <span className="muted">No products listed</span>;
  const visible = items.slice(0, 2);
  const hidden = items.length - visible.length;
  return (
    <div className="issue-products-cell">
      {visible.map((item, index) => (
        <span key={`${item.variantId || item.sku || item.productName}-${index}`}>
          <b>{item.quantity}×</b> {item.productName || 'Unknown product'}
        </span>
      ))}
      {hidden > 0 && <small>+{hidden} more line item{hidden === 1 ? '' : 's'}</small>}
    </div>
  );
}

export default function IssuesTable({
  issues,
  loading,
  canDecide,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
  onAction,
}: IssuesTableProps) {
  return (
    <>
      <div className="table-wrap issues-table-wrap">
        <table className="data-table issues-table">
          <thead>
            <tr>
              <th>Issue ID</th>
              <th>Order Number</th>
              <th>Customer</th>
              <th>Issue Type</th>
              <th>Reported Products</th>
              <th>Description</th>
              <th>Reported Date</th>
              <th>Status</th>
              <th>Decision Date</th>
              <th>Decided By</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`issue-skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span
                        className="skeleton"
                        style={{
                          width: column === 2 || column === 4 || column === 5 ? 150 : column === 1 ? 120 : 68,
                          height: 11,
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : issues.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty issue-empty">
                    <span className="payment-empty-icon"><MessageSquare size={22} /></span>
                    <b>No issue reports found</b>
                    <span>Try another status filter or refresh the report list.</span>
                  </div>
                </td>
              </tr>
            ) : (
              issues.map((issue) => {
                const report = issue.issue;
                const open = report.status === 'OPEN';
                const units = issueUnitCount(report);
                return (
                  <tr key={report.publicId || `${issue.orderId}-${report.createdAt}`}>
                    <td>
                      <span className="mono issue-id" title={report.publicId}>
                        {shortId(report.publicId, 12)}
                      </span>
                    </td>
                    <td>
                      <div className="issue-order-number">{issue.orderNumber || '—'}</div>
                    </td>
                    <td>
                      <div className="issue-customer-cell">
                        <b>{issue.customerName || 'Customer unavailable'}</b>
                        <span>{issue.customerEmail || (issue.customerId ? `ID ${shortId(issue.customerId, 10)}` : '—')}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${issueTypeTone(report.type)}`}>
                        {issueTypeLabel(report.type)}
                      </span>
                    </td>
                    <td>
                      <ProductsCell issue={issue} />
                      {units > 0 && (
                        <small className="issue-unit-count">
                          {units} unit{units === 1 ? '' : 's'} reported
                        </small>
                      )}
                    </td>
                    <td>
                      <span className="issue-description-cell" title={report.description || undefined}>
                        {report.description || '—'}
                      </span>
                    </td>
                    <td className="issue-date-cell">{formatDateShort(report.createdAt)}</td>
                    <td>
                      <span className={`badge ${issueStatusTone(report.status)}`}>
                        {issueStatusLabel(report.status)}
                      </span>
                    </td>
                    <td className="issue-date-cell">{formatDateTime(report.decidedAt)}</td>
                    <td>
                      <span className="issue-decided-by" title={issue.decidedBy || undefined}>
                        {issue.decidedBy || '—'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions issue-row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(issue)}
                          title="View issue details"
                          aria-label={`View issue ${report.publicId}`}
                        >
                          <Eye size={14} />
                        </button>
                        {canDecide && open && (
                          <>
                            <button
                              type="button"
                              className="icon-btn issue-action-refund"
                              onClick={() => onAction(issue, 'refund')}
                              title="Approve refund"
                              aria-label={`Approve refund for order ${issue.orderNumber}`}
                            >
                              <Undo2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn issue-action-reship"
                              onClick={() => onAction(issue, 'reship')}
                              title="Approve reshipment"
                              aria-label={`Approve reshipment for order ${issue.orderNumber}`}
                            >
                              <PackageCheck size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => onAction(issue, 'reject')}
                              title="Reject issue"
                              aria-label={`Reject issue for order ${issue.orderNumber}`}
                            >
                              <XCircle size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination issues-pagination">
        <div>
          Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b>
          {' '}({totalElements} filtered issue{totalElements === 1 ? '' : 's'})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={size} onChange={(event) => onSizeChange(Number(event.target.value))} aria-label="Rows per page">
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button
            type="button"
            className="btn ghost small"
            disabled={page <= 0 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={page + 1 >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
