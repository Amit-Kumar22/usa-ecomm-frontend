'use client';

import React from 'react';
import { BellOff, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import type { AdminNotification } from '../../../types/admin-notification.types';
import {
  categoryLabel,
  channelClass,
  formatNotificationDate,
  humanizeEnum,
  isRetryable,
  statusClass,
} from '../../../lib/admin-notifications';

const COLUMN_COUNT = 11;
const PAGE_SIZES = [10, 20, 50, 100];

interface NotificationTableProps {
  rows: AdminNotification[];
  loading: boolean;
  /** True when a client-side search hid every row of a non-empty page. */
  searchActive: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  canRetry: boolean;
  retryingId: string | null;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (notification: AdminNotification) => void;
  onRetry: (notification: AdminNotification) => void;
}

export default function NotificationTable({
  rows,
  loading,
  searchActive,
  page,
  size,
  totalElements,
  totalPages,
  canRetry,
  retryingId,
  onPageChange,
  onSizeChange,
  onView,
  onRetry,
}: NotificationTableProps) {
  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min(totalElements, (page + 1) * size);

  return (
    <>
      <div className="table-wrap">
        <table className="data-table notif-table">
          <thead>
            <tr>
              <th>Notification ID</th>
              <th>Recipient</th>
              <th>Channel</th>
              <th>Template</th>
              <th>Subject</th>
              <th>Category</th>
              <th>Status</th>
              <th className="text-center">Attempts</th>
              <th>Created At</th>
              <th>Sent At</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, r) => (
                <tr key={`sk-${r}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, c) => (
                    <td key={c}>
                      <span className="skeleton" style={{ width: c === 1 || c === 4 ? 110 : 54, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><BellOff size={22} /></span>
                    <b>{searchActive ? 'No matches on this page' : 'No notifications found'}</b>
                    <span>
                      {searchActive
                        ? 'The search only looks at the records loaded on this page. Clear it or move to another page.'
                        : 'Try changing the status, channel, template or user filters.'}
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((n) => {
                const retryable = canRetry && isRetryable(n);
                return (
                  <tr key={n.id}>
                    <td>
                      <span className="mono notif-id" title={n.id}>{n.id}</span>
                    </td>
                    <td>
                      {n.recipient
                        ? <span className="notif-recipient" title={n.recipient}>{n.recipient}</span>
                        : <span className="muted">{n.channel === 'PUSH' ? 'Push device' : '—'}</span>}
                      {n.userId && <small className="notif-sub mono" title={`Customer ${n.userId}`}>User {n.userId}</small>}
                    </td>
                    <td><span className={channelClass(n.channel)}>{n.channel || '—'}</span></td>
                    <td><span className="notif-template">{humanizeEnum(n.template)}</span></td>
                    <td>
                      {n.subject
                        ? <span className="notif-subject" title={n.subject}>{n.subject}</span>
                        : <span className="muted">—</span>}
                    </td>
                    <td><span className="badge gray">{categoryLabel(n.category)}</span></td>
                    <td>
                      <span className={statusClass(n.status)}>{humanizeEnum(n.status)}</span>
                      {n.lastError && <small className="notif-sub notif-sub-error" title={n.lastError}>{n.lastError}</small>}
                    </td>
                    <td className="text-center">{n.attempts ?? 0}</td>
                    <td className="notif-date">{formatNotificationDate(n.createdAt)}</td>
                    <td className="notif-date">
                      {formatNotificationDate(n.sentAt)}
                      {n.nextAttemptAt && n.status !== 'SENT' && (
                        <small className="notif-sub">Next try {formatNotificationDate(n.nextAttemptAt)}</small>
                      )}
                    </td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => onView(n), title: 'View details', ariaLabel: `View details of notification ${n.id}` }}
                        menuLabel={`More actions for notification ${n.id}`}
                        items={[
                          {
                            label: retryingId === n.id ? 'Retrying…' : 'Retry sending',
                            icon: <RotateCw size={14} className={retryingId === n.id ? 'spin' : undefined} />,
                            onClick: () => onRetry(n),
                            disabled: retryingId === n.id,
                            title: 'Retry sending',
                            hidden: !retryable,
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination notif-pagination">
        <div>
          {totalElements > 0 ? (
            <>Showing <b>{from}–{to}</b> of <b>{totalElements}</b> · Page <b>{page + 1}</b> of <b>{Math.max(totalPages, 1)}</b></>
          ) : (
            <>No records</>
          )}
        </div>
        <div className="notif-pagination-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Records per page" disabled={loading}>
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
