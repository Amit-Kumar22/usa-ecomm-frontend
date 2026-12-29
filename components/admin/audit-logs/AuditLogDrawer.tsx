'use client';

import React from 'react';
import { GitCompare, Globe, History, UserRound, X } from 'lucide-react';
import type { AuditLog } from '../../../types/admin-audit-log.types';
import {
  auditChanges,
  auditRoles,
  formatAuditDate,
  formatAuditValue,
} from '../../../lib/admin-audit-logs';
import AuditActionBadge from './AuditActionBadge';
import styles from './AuditLogs.module.css';

function Field({ label, value, mono, wide }: { label: string; value?: React.ReactNode; mono?: boolean; wide?: boolean }) {
  return (
    <div className={`kv${wide ? ' notif-kv-wide' : ''}`}>
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{value || '—'}</div>
    </div>
  );
}

function Value({ label, value, tone }: { label: string; value: unknown; tone: string }) {
  const text = formatAuditValue(value);
  return (
    <td data-label={label} className={text === null ? undefined : tone}>
      {text === null ? <span className="muted">No value</span> : <pre>{text}</pre>}
    </td>
  );
}

function Changes({ changes }: { changes: unknown }) {
  const rows = auditChanges(changes);
  if (!rows) return <pre className={styles.raw}>{formatAuditValue(changes)}</pre>;
  if (rows.length === 0) return <p className="muted">No field changes were recorded for this entry.</p>;
  return (
    <table className={styles.diff}>
      <thead>
        <tr><th>Field</th><th>Before</th><th>After</th></tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.field}>
            <th scope="row">{row.field}</th>
            <Value label="Before" value={row.before} tone={styles.before} />
            <Value label="After" value={row.after} tone={styles.after} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Escape and focus are handled by AdminOverlayManager through data-modal-close. */
export default function AuditLogDrawer({ log, onClose }: { log: AuditLog; onClose: () => void }) {
  return (
    <div className="payment-drawer-backdrop">
      <aside className="payment-drawer notif-drawer" role="dialog" aria-modal="true" aria-label="Audit log details">
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Audit log details</span>
            <h2>{log.entityType || 'Record'}</h2>
            <div className="payment-drawer-tags">
              <AuditActionBadge action={log.action} />
              <span>{formatAuditDate(log.createdAt, true)}</span>
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details" data-modal-close>
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          <section className="payment-section">
            <h4><GitCompare size={15} /> Changes</h4>
            <Changes changes={log.changes} />
          </section>

          <section className="payment-section">
            <h4><History size={15} /> Record</h4>
            <div className="payment-kv">
              <Field label="Entity type" value={log.entityType} />
              <Field label="Date & time" value={formatAuditDate(log.createdAt, true)} />
              <Field label="Entity ID" value={log.entityId} mono wide />
              <Field label="Audit log ID" value={log.id} mono wide />
            </div>
          </section>

          <section className="payment-section">
            <h4><UserRound size={15} /> Actor</h4>
            <div className="payment-kv">
              <Field label="Email" value={log.actorEmail} />
              <Field label="Roles" value={auditRoles(log.actorRoles).join(', ')} />
              <Field label="Actor ID" value={log.actorId} mono wide />
            </div>
          </section>

          <section className="payment-section">
            <h4><Globe size={15} /> Request</h4>
            <div className="payment-kv">
              <Field label="Method" value={log.requestMethod} />
              <Field label="IP address" value={log.ipAddress} mono />
              <Field label="Path" value={log.requestPath} mono wide />
              <Field label="Trace ID" value={log.traceId} mono wide />
              <Field label="User agent" value={log.userAgent} wide />
            </div>
          </section>
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
