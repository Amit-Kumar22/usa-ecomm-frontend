'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, RotateCw, Send, X } from 'lucide-react';
import type { AdminNotification } from '../../../types/admin-notification.types';
import {
  categoryLabel,
  channelClass,
  formatNotificationDate,
  humanizeEnum,
  isRetryable,
  statusClass,
} from '../../../lib/admin-notifications';

interface NotificationDetailsDrawerProps {
  notification: AdminNotification | null;
  canRetry: boolean;
  retrying: boolean;
  /** Open straight on the "send again?" confirmation (row Retry button). */
  initialConfirm?: boolean;
  onClose: () => void;
  onRetry: (notification: AdminNotification) => void;
}

function Field({ label, children, mono, wide }: { label: string; children: React.ReactNode; mono?: boolean; wide?: boolean }) {
  const empty = children === null || children === undefined || children === '';
  return (
    <div className={`kv${wide ? ' notif-kv-wide' : ''}`}>
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

/** Read-only details. The API never exposes message contents, so none are shown. */
export default function NotificationDetailsDrawer({
  notification,
  canRetry,
  retrying,
  initialConfirm = false,
  onClose,
  onRetry,
}: NotificationDetailsDrawerProps) {
  const [confirming, setConfirming] = useState(initialConfirm);

  useEffect(() => {
    setConfirming(initialConfirm);
  }, [notification?.id, notification?.status, initialConfirm]);

  useEffect(() => {
    if (!notification) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notification, onClose]);

  if (!notification) return null;
  const n = notification;
  const retryable = isRetryable(n);
  const showRetry = canRetry && retryable;

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer notif-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Notification details"
      >
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Notification details</span>
            <h2>{humanizeEnum(n.template)}</h2>
            <div className="payment-drawer-tags">
              <span className={statusClass(n.status)}>{humanizeEnum(n.status)}</span>
              <span className={channelClass(n.channel)}>{n.channel || '—'}</span>
              <span className="badge gray">{categoryLabel(n.category)}</span>
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details" data-modal-close>
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {n.status === 'FAILED' && n.lastError && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Delivery failed</b>
                <span className="notif-error-text">{n.lastError}</span>
              </div>
            </div>
          )}

          <section className="payment-section">
            <h4><Send size={15} /> Message</h4>
            <div className="payment-kv">
              <Field label="Notification ID" mono wide>{n.id}</Field>
              <Field label="Recipient" wide>{n.recipient || (n.channel === 'PUSH' ? 'Push device (no address)' : null)}</Field>
              <Field label="User ID" mono wide>{n.userId || (n.category === 'STAFF' ? 'Staff alert (no customer)' : null)}</Field>
              <Field label="Channel"><span className={channelClass(n.channel)}>{n.channel || '—'}</span></Field>
              <Field label="Template">{humanizeEnum(n.template)}</Field>
              <Field label="Subject" wide>{n.subject}</Field>
              <Field label="Category">{categoryLabel(n.category)}</Field>
            </div>
          </section>

          <section className="payment-section">
            <h4><RotateCw size={15} /> Delivery</h4>
            <div className="payment-kv">
              <Field label="Status"><span className={statusClass(n.status)}>{humanizeEnum(n.status)}</span></Field>
              <Field label="Attempts">{String(n.attempts ?? 0)}</Field>
              <Field label="Retryable">
                {n.retryable === true ? 'Yes' : n.retryable === false ? 'No' : null}
              </Field>
              <Field label="Next Attempt At">{n.nextAttemptAt ? formatNotificationDate(n.nextAttemptAt) : null}</Field>
              <Field label="Created At">{formatNotificationDate(n.createdAt)}</Field>
              <Field label="Sent At">{n.sentAt ? formatNotificationDate(n.sentAt) : null}</Field>
              <Field label="Last Error" wide>
                {n.lastError ? <span className="notif-error-text">{n.lastError}</span> : null}
              </Field>
            </div>
          </section>

          <p className="notif-privacy-note">
            <Info size={13} /> Message contents are never stored for viewing, so they are not shown here.
          </p>
        </div>

        <footer className="payment-drawer-foot">
          {retryable && !canRetry && (
            <span className="payment-drawer-note">Only an Admin or Super Admin can retry failed messages.</span>
          )}
          {showRetry && confirming ? (
            <>
              <span className="payment-drawer-note">
                Send this {n.channel ? n.channel.toLowerCase() : 'message'} again{n.recipient ? ` to ${n.recipient}` : ''}?
              </span>
              <button type="button" className="btn ghost" onClick={() => setConfirming(false)} disabled={retrying}>
                Cancel
              </button>
              <button type="button" className="btn primary" onClick={() => onRetry(n)} disabled={retrying}>
                <RotateCw size={15} className={retrying ? 'spin' : undefined} /> {retrying ? 'Retrying…' : 'Yes, retry'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn ghost" onClick={onClose} data-modal-close>Close</button>
              {showRetry && (
                <button type="button" className="btn primary" onClick={() => setConfirming(true)}>
                  <RotateCw size={15} /> Retry sending
                </button>
              )}
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}
