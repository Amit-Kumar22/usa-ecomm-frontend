'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Eye, History } from 'lucide-react';
import type { AuditLog } from '../../../types/admin-audit-log.types';
import { auditChanges, auditRoles, formatAuditDate } from '../../../lib/admin-audit-logs';
import AuditActionBadge from './AuditActionBadge';
import styles from './AuditLogs.module.css';

const COLUMNS = [
  'Action', 'Entity Type', 'Entity ID', 'Actor Email', 'Actor ID', 'Actor Roles', 'Changes',
  'Date & Time', 'IP Address', 'Method', 'Request Path', 'Trace ID',
];
const PAGE_SIZES = [10, 20, 50, 100];

interface AuditLogTableProps {
  rows: AuditLog[];
  loading: boolean;
  /** True when filters are applied, for the empty message. */
  filtered: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (log: AuditLog) => void;
}

function Truncated({ value, wide }: { value?: string | null; wide?: boolean }) {
  if (!value) return <span className="muted">—</span>;
  return <span className={`mono ${styles.truncated} ${wide ? styles.wide : ''}`} title={value}>{value}</span>;
}

function changesSummary(log: AuditLog): string {
  const changes = auditChanges(log.changes);
  if (!changes) return 'See details';
  if (changes.length === 0) return 'None recorded';
  const names = changes.slice(0, 2).map((change) => change.field).join(', ');
  return changes.length > 2 ? `${names} +${changes.length - 2} more` : names;
}

export default function AuditLogTable({
  rows,
  loading,
  filtered,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
}: AuditLogTableProps) {
  const first = page * size + 1;
  const last = Math.min(totalElements, (page + 1) * size);

  return (
    <>
      <div className="table-wrap" aria-busy={loading}>
        <table className="data-table notif-table">
          <thead>
            <tr>
              {COLUMNS.map((column) => <th key={column}>{column}</th>)}
              <th className={styles.sticky}>Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, r) => (
                <tr key={`sk-${r}`}>
                  {Array.from({ length: COLUMNS.length + 1 }).map((__, c) => (
                    <td key={c}><span className="skeleton" style={{ display: 'inline-block', width: c === 3 || c === 10 ? 120 : 60, height: 11 }} /></td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length + 1} className={styles.emptyCell}>
                  <div className={`payment-empty ${styles.empty}`}>
                    <span className="payment-empty-icon"><History size={22} /></span>
                    <b>No audit logs found</b>
                    <span>
                      {filtered
                        ? 'No records match these filters. IDs and entity types must match in full.'
                        : 'Changes made by staff will appear here.'}
                    </span>
                  </div>
                </td>
              </tr>
            ) : rows.map((log) => (
              <tr key={log.id}>
                <td><AuditActionBadge action={log.action} /></td>
                <td><b className={styles.entity}>{log.entityType || '—'}</b></td>
                <td><Truncated value={log.entityId} /></td>
                <td>{log.actorEmail || <span className="muted">—</span>}</td>
                <td><Truncated value={log.actorId} /></td>
                <td>{auditRoles(log.actorRoles).join(', ') || <span className="muted">—</span>}</td>
                <td><span className={styles.changes}>{changesSummary(log)}</span></td>
                <td className="notif-date">{formatAuditDate(log.createdAt)}</td>
                <td className="mono">{log.ipAddress || <span className="muted">—</span>}</td>
                <td>{log.requestMethod ? <span className="badge gray">{log.requestMethod}</span> : <span className="muted">—</span>}</td>
                <td><Truncated value={log.requestPath} wide /></td>
                <td><Truncated value={log.traceId} /></td>
                <td className={styles.sticky}>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => onView(log)}
                    aria-label={`View details: ${log.action ?? 'change'} ${log.entityType ?? ''} ${log.entityId ?? ''}`}
                  >
                    <Eye size={13} /> View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination notif-pagination">
        <div aria-live="polite">
          {loading ? 'Loading audit logs…' : totalElements > 0 ? (
            <>Showing <b>{first}–{last}</b> of <b>{totalElements.toLocaleString('en-US')}</b> records · Page <b>{page + 1}</b> of <b>{Math.max(totalPages, 1)}</b></>
          ) : '0 records'}
        </div>
        <div className="notif-pagination-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Records per page" disabled={loading}>
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft size={14} /> Previous
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
