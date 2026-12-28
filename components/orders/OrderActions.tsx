'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Ban, Loader2, PauseCircle, PlayCircle, ShieldAlert, X } from 'lucide-react';
import { adminOrdersService } from '../../services/admin/admin-orders.service';
import {
  canCancelOrder,
  canHoldOrder,
  canOverrideOrder,
  canResumeOrder,
  orderActionErrorMessage,
  orderStatusLabel,
  overrideStatusOptions,
  type OrderPermissions,
} from '../../lib/admin-orders';
import type { AdminOrder } from '../../types/admin-orders.types';

type ActionKind = 'cancel' | 'hold' | 'resume' | 'override';

interface OrderActionsProps {
  orderId: string;
  order: AdminOrder;
  token: string | null;
  permissions: OrderPermissions;
  onUpdated: (order: AdminOrder, message: string) => void;
  /** Only Resume and Cancel, for the fraud review banner. */
  reviewOnly?: boolean;
}

const MIN_OVERRIDE_REASON = 10;

const ACTION_COPY: Record<ActionKind, { title: string; confirm: string; placeholder: string }> = {
  cancel: {
    title: 'Cancel order',
    confirm: 'Confirm cancellation',
    placeholder: 'Explain why this order is being cancelled',
  },
  hold: {
    title: 'Place order on hold',
    confirm: 'Place on hold',
    placeholder: 'Explain why this order is being held',
  },
  resume: {
    title: 'Resume order',
    confirm: 'Resume order',
    placeholder: 'Explain why this order is being resumed',
  },
  override: {
    title: 'Override order status',
    confirm: 'Apply override',
    placeholder: 'Describe the reason for this manual override (minimum 10 characters)',
  },
};

export default function OrderActions({
  orderId,
  order,
  token,
  permissions,
  onUpdated,
  reviewOnly = false,
}: OrderActionsProps) {
  const status = order.order?.status ?? null;
  const [action, setAction] = useState<ActionKind | null>(null);
  const [reason, setReason] = useState('');
  const [targetStatus, setTargetStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  // Blocks a second request from a fast double click before `submitting` re-renders.
  const submittingRef = useRef(false);

  const statusOptions = useMemo(() => overrideStatusOptions(status), [status]);

  const available = {
    cancel: permissions.canCancel && canCancelOrder(status),
    hold: !reviewOnly && permissions.canHold && canHoldOrder(status),
    resume: permissions.canResume && canResumeOrder(status),
    override: !reviewOnly && permissions.canOverrideStatus && canOverrideOrder(status),
  };
  const anyAction = Object.values(available).some(Boolean);

  function open(kind: ActionKind) {
    setAction(kind);
    setReason('');
    setTargetStatus(kind === 'override' ? statusOptions[0]?.value ?? '' : '');
    setError('');
  }

  function close() {
    if (submitting) return;
    setAction(null);
    setReason('');
    setTargetStatus('');
    setError('');
  }

  async function submit() {
    if (!action || submittingRef.current) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please provide a reason.');
      return;
    }
    if (action === 'override') {
      if (trimmed.length < MIN_OVERRIDE_REASON) {
        setError(`Please provide at least ${MIN_OVERRIDE_REASON} characters for the override reason.`);
        return;
      }
      if (!targetStatus) {
        setError('Select the status to override to.');
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      let updated: AdminOrder;
      let message: string;
      switch (action) {
        case 'cancel':
          updated = await adminOrdersService.cancelOrder(orderId, trimmed, token);
          message = 'Order cancelled.';
          break;
        case 'hold':
          updated = await adminOrdersService.holdOrder(orderId, trimmed, token);
          message = 'Order placed on hold.';
          break;
        case 'resume':
          updated = await adminOrdersService.resumeOrder(orderId, trimmed, token);
          message = updated?.order?.status
            ? `Order resumed. It is now ${orderStatusLabel(updated.order.status)}.`
            : 'Order resumed.';
          break;
        case 'override':
        default:
          updated = await adminOrdersService.overrideOrderStatus(orderId, targetStatus, trimmed, token);
          message = `Order status overridden to ${orderStatusLabel(targetStatus)}.`;
          break;
      }
      setAction(null);
      setReason('');
      setTargetStatus('');
      onUpdated(updated, message);
    } catch (cause) {
      // The order shown is unchanged, and the dialog stays open with the reason so it can be retried.
      setError(orderActionErrorMessage(cause));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const copy = action ? ACTION_COPY[action] : null;
  if (reviewOnly && !anyAction) return null;

  const cancelButton = available.cancel && (
    <button type="button" className="btn ghost small" onClick={() => open('cancel')}>
      <Ban size={14} /> {reviewOnly ? 'Cancel Order' : 'Cancel order'}
    </button>
  );
  const resumeButton = available.resume && (
    <button type="button" className={`btn ${reviewOnly ? 'primary' : 'ghost'} small`} onClick={() => open('resume')}>
      <PlayCircle size={14} /> {reviewOnly ? 'Resume Order' : 'Resume'}
    </button>
  );

  return (
    <>
      <div className="row-actions" style={{ gap: 8, flexWrap: 'wrap' }}>
        {reviewOnly ? resumeButton : cancelButton}
        {available.hold && (
          <button type="button" className="btn ghost small" onClick={() => open('hold')}>
            <PauseCircle size={14} /> Hold
          </button>
        )}
        {reviewOnly ? cancelButton : resumeButton}
        {available.override && (
          <button type="button" className="btn ghost small" onClick={() => open('override')}>
            <ShieldAlert size={14} /> Override status
          </button>
        )}
      </div>

      {!anyAction && (
        <p className="orders-muted-note" style={{ marginTop: 8 }}>
          No manual actions are available for this order in its current state with your role.
        </p>
      )}

      {action && copy && (
        <div className="modal-backdrop" onClick={close} role="presentation">
          <div className="modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={copy.title}>
            <div className="refund-modal-head">
              <div>
                <h3>{copy.title}</h3>
                <p className="muted">Order {order.order?.orderNumber || '—'}</p>
              </div>
              <button data-modal-close
                type="button"
                className="icon-btn"
                onClick={close}
                disabled={submitting}
                aria-label="Close dialog"
                style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            {action === 'resume' && order.heldFrom && (
              <p className="orders-muted-note" style={{ margin: '0 0 10px' }}>
                The order continues from where it was held: <b>{orderStatusLabel(order.heldFrom)}</b>.
              </p>
            )}
            {action === 'override' && (
              <p className="orders-muted-note" style={{ margin: '0 0 10px' }}>
                Current status: <b>{status ? orderStatusLabel(status) : '—'}</b>. Only the statuses this order can move to are listed;
                the override moves no stock or money and sends no emails.
              </p>
            )}
            {action === 'override' && (
              <label className="field" style={{ marginBottom: 14 }}>
                <span>New status</span>
                <select
                  value={targetStatus}
                  onChange={(event) => { setTargetStatus(event.target.value); setError(''); }}
                  disabled={submitting}
                >
                  <option value="">Select status</option>
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}

            <label className="field" style={{ marginBottom: 14 }}>
              <span>{action === 'override' ? 'Override reason' : 'Reason'}</span>
              <textarea
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(event) => { setReason(event.target.value); setError(''); }}
                placeholder={copy.placeholder}
                disabled={submitting}
                style={{ resize: 'vertical', minHeight: 70 }}
              />
              <small className="field-hint">
                {reason.length}/500{action === 'override' ? ` · Minimum ${MIN_OVERRIDE_REASON} characters` : ''}
              </small>
            </label>

            {error && <div className="auth-error" style={{ marginBottom: 14 }} role="alert">{error}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={close} disabled={submitting}>
                Keep as is
              </button>
              <button
                type="button"
                className={`btn ${action === 'cancel' ? 'orders-cancel-button' : 'primary'}`}
                onClick={submit}
                disabled={submitting || !reason.trim() || (action === 'override' && (!targetStatus || reason.trim().length < MIN_OVERRIDE_REASON))}
              >
                {submitting ? <Loader2 size={15} className="spin" /> : null}
                {submitting ? 'Working…' : copy.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
