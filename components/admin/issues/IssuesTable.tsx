'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquare,
  PackageCheck,
  Repeat2,
  Undo2,
  XCircle,
} from 'lucide-react';
import {
  formatDateShort,
  formatDateTime,
  issueActionsFor,
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
  shortId,
} from '../../../lib/issues';
import { useStaffNames } from '../../../hooks/use-staff-names';
import type { AdminIssue, IssueAction, IssueItem } from '../../../types/issue.types';

const COLUMN_COUNT = 13;
/** Line items shown per row; the rest are summarised and visible in the details popup. */
const VISIBLE_ITEMS = 3;

const ACTION_BUTTONS: Record<IssueAction, { icon: React.ReactNode; title: string; className: string }> = {
  refund: { icon: <Undo2 size={14} />, title: 'Approve refund', className: 'issue-action-refund' },
  reship: { icon: <PackageCheck size={14} />, title: 'Approve reshipment', className: 'issue-action-reship' },
  exchange: { icon: <Repeat2 size={14} />, title: 'Approve size exchange', className: 'issue-action-exchange' },
  reject: { icon: <XCircle size={14} />, title: 'Reject issue', className: 'danger' },
};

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

/** One line per reported item, so product, SKU, variant and quantity stay aligned across cells. */
function ItemLines({
  items,
  render,
  className,
}: {
  items: IssueItem[];
  render: (item: IssueItem) => React.ReactNode;
  className?: string;
}) {
  if (items.length === 0) return <span className="muted">—</span>;
  const visible = items.slice(0, VISIBLE_ITEMS);
  const hidden = items.length - visible.length;
  return (
    <div className={`issue-item-lines ${className ?? ''}`}>
      {visible.map((item, index) => (
        <span key={`${item.variantId || item.sku || item.productName}-${index}`}>{render(item)}</span>
      ))}
      {hidden > 0 && <small>+{hidden} more</small>}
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
  const staffName = useStaffNames(issues.map((issue) => issue.decidedBy));
  return (
    <>
      <div className="table-wrap issues-table-wrap">
        <table className="data-table issues-table">
          <thead>
            <tr>
              <th>Issue ID</th>
              <th>Order Number</th>
              <th>Product Name</th>
              <th>SKU</th>
              <th>Variant</th>
              <th className="text-right">Qty</th>
              <th>Issue Type</th>
              <th>Description</th>
              <th>Reported</th>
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
                        style={{ width: column === 2 || column === 7 ? 130 : column === 5 ? 24 : 64, height: 11 }}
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
                const items = report.items ?? [];
                const actions = canDecide ? issueActionsFor(report) : [];
                return (
                  <tr key={report.publicId || `${issue.orderId}-${report.createdAt}`}>
                    <td>
                      <span className="mono issue-id" title={report.publicId}>{shortId(report.publicId, 12)}</span>
                    </td>
                    <td>
                      <div className="issue-order-number">{issue.orderNumber || '—'}</div>
                    </td>
                    <td className="issue-product-col">
                      <ItemLines items={items} render={(item) => item.productName || 'Unknown product'} />
                    </td>
                    <td>
                      <ItemLines items={items} className="mono" render={(item) => item.sku || '—'} />
                    </td>
                    <td>
                      <ItemLines
                        items={items}
                        render={(item) => (
                          <>
                            {item.variantName || '—'}
                            {item.exchange && (
                              <em className="issue-item-exchange" title={item.exchange.sku || undefined}>
                                → {item.exchange.variantName || item.exchange.sku || 'new size'}
                              </em>
                            )}
                          </>
                        )}
                      />
                    </td>
                    <td className="text-right">
                      <ItemLines items={items} className="issue-item-qty" render={(item) => item.quantity} />
                    </td>
                    <td>
                      <span className={`badge ${issueTypeTone(report.type)}`}>{issueTypeLabel(report.type)}</span>
                    </td>
                    <td>
                      <span className="issue-description-cell" title={report.description || undefined}>
                        {report.description || '—'}
                      </span>
                    </td>
                    <td className="issue-date-cell">{formatDateShort(report.createdAt)}</td>
                    <td>
                      <span className={`badge ${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</span>
                    </td>
                    <td className="issue-date-cell">{report.decidedAt ? formatDateTime(report.decidedAt) : '—'}</td>
                    <td>
                      <span className="issue-decided-by">{issue.decidedBy ? (staffName(issue.decidedBy) ?? '…') : '—'}</span>
                    </td>
                    <td>
                      <div className="row-actions issue-row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(issue)}
                          title="View details"
                          aria-label={`View issue ${report.publicId}`}
                        >
                          <Eye size={14} />
                        </button>
                        {actions.map((action) => {
                          const button = ACTION_BUTTONS[action];
                          return (
                            <button
                              key={action}
                              type="button"
                              className={`icon-btn ${button.className}`}
                              onClick={() => onAction(issue, action)}
                              title={button.title}
                              aria-label={`${button.title} for order ${issue.orderNumber}`}
                            >
                              {button.icon}
                            </button>
                          );
                        })}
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
          Page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b>
          {' '}· {totalElements} report{totalElements === 1 ? '' : 's'}
        </div>
        <div className="issues-pagination-controls">
          <select
            value={size}
            onChange={(event) => onSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
            disabled={loading}
          >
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
