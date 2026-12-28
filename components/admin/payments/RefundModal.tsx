'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { AdminPayment } from '../../../types/payment.types';
import { adminPaymentService } from '../../../services/admin/admin-payment.service';
import RefundLimitNotice from '../refunds/RefundLimitNotice';
import { useRefundLimit } from '../../../hooks/use-refund-limit';
import { refundLimitError, refundRoleLimitMessage } from '../../../lib/refund-limit';
import {
  formatMoney,
  getRefundEligibility,
  newIdempotencyKey,
  remainingRefundableMinor,
} from '../../../lib/payments';

interface RefundModalProps {
  payment: AdminPayment | null;
  token: string | null;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

export default function RefundModal({ payment, token, onClose, onResult }: RefundModalProps) {
  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  /** Kept while the outcome of a request is unknown, so sending it again cannot refund twice. */
  const attemptRef = useRef<{ key: string; body: string } | null>(null);
  const roleLimit = useRefundLimit(Boolean(payment));
  const limitReady = roleLimit.status === 'ready';
  const denied = roleLimit.status === 'denied';

  useEffect(() => {
    if (!payment) return;
    setMode('full');
    setAmount('');
    setReason('');
    setSubmitting(false);
    setError('');
    attemptRef.current = null;
  }, [payment]);

  if (!payment) return null;

  const eligibility = getRefundEligibility(payment);
  const remainingMinor = remainingRefundableMinor(payment);
  const currency = payment.amount?.currency || payment.capturedAmount?.currency || 'USD';
  const remainingMoney = { amount: (remainingMinor / 100).toFixed(2), amountMinor: remainingMinor, currency };
  const capturedMoney = payment.capturedAmount ?? payment.amount;

  const partialMinor = amount.trim() ? Math.round(Number(amount) * 100) : null;
  const limitError = eligibility.eligible
    ? refundLimitError(mode === 'partial' ? partialMinor : remainingMinor, currency, roleLimit.limit)
    : '';

  const submit = async () => {
    if (submittingRef.current || !limitReady || limitError) return;
    if (!eligibility.eligible) {
      setError(eligibility.reason);
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Please provide a reason for the refund.');
      return;
    }

    let payload: { amount?: number; paymentId: string; reason: string };
    if (mode === 'partial') {
      const value = Number(amount);
      if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
        setError('Enter a valid refund amount greater than zero.');
        return;
      }
      const minor = Math.round(value * 100);
      if (minor > remainingMinor) {
        setError(`Amount cannot exceed the remaining refundable balance of ${formatMoney(remainingMoney)}.`);
        return;
      }
      payload = { amount: Number(value.toFixed(2)), paymentId: payment.publicId, reason: trimmedReason };
    } else {
      payload = { paymentId: payment.publicId, reason: trimmedReason };
    }

    if (!payment.orderId) {
      setError('This payment has no associated order, so it cannot be refunded.');
      return;
    }

    const body = JSON.stringify(payload);
    const key = attemptRef.current?.body === body ? attemptRef.current.key : newIdempotencyKey();
    attemptRef.current = { key, body };
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const refund = await adminPaymentService.refund(
        payment.orderId,
        payload,
        key,
        token,
      );
      attemptRef.current = null;
      const status = refund?.status || 'PENDING';
      const ok = status !== 'FAILED' && status !== 'CANCELLED';
      const message =
        status === 'COMPLETED'
          ? 'Refund completed successfully.'
          : status === 'FAILED'
            ? 'PayPal rejected the refund. Please review and try again.'
            : status === 'CANCELLED'
              ? 'Refund was cancelled.'
              : 'Refund submitted. It is now pending PayPal confirmation.';
      onResult(message, ok);
    } catch (err: unknown) {
      const status = (err as { status?: unknown } | null)?.status;
      if (typeof status === 'number' && status < 500) attemptRef.current = null;
      const aboveLimit = refundRoleLimitMessage(err);
      if (aboveLimit) {
        setError(aboveLimit);
        // The limit shown did not match the server's, so read it again.
        roleLimit.reload();
      } else if (status === 403) setError('You do not have permission to refund this order.');
      else setError(err instanceof Error ? err.message : 'Failed to submit refund.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop refund-backdrop" onClick={() => !submitting && onClose()}>
      <div className="modal refund-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Refund payment">
        <div className="refund-modal-head">
          <div>
            <h3>Refund Payment</h3>
            <p className="muted">Order {payment.orderNumber || '—'}</p>
          </div>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} disabled={submitting} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        <div className="refund-summary">
          <div><span>Captured</span><b>{formatMoney(capturedMoney)}</b></div>
          <div><span>Already refunded</span><b>{formatMoney(payment.refundedAmount)}</b></div>
          <div><span>Remaining refundable</span><b style={{ color: 'var(--green-dark)' }}>{formatMoney(remainingMoney)}</b></div>
        </div>

        {!eligibility.eligible && (
          <div className="review-alert">
            <AlertTriangle size={18} />
            <div>
              <b>Refund unavailable</b>
              <span>{eligibility.reason}</span>
            </div>
          </div>
        )}

        {!denied && <div className="refund-options">
          <label className={`refund-option ${mode === 'full' ? 'selected' : ''}`}>
            <input type="radio" name="refund-mode" checked={mode === 'full'} onChange={() => { setMode('full'); setError(''); }} disabled={submitting} />
            <span>
              <b>Full Refund</b>
              <small>Refund all {formatMoney(remainingMoney)}. Unshipped stock is returned.</small>
            </span>
          </label>
          <label className={`refund-option ${mode === 'partial' ? 'selected' : ''}`}>
            <input type="radio" name="refund-mode" checked={mode === 'partial'} onChange={() => { setMode('partial'); setError(''); }} disabled={submitting} />
            <span>
              <b>Partial Refund</b>
              <small>Enter a custom amount. Stock is not changed.</small>
            </span>
          </label>
        </div>}

        <RefundLimitNotice state={roleLimit} />

        {!denied && mode === 'partial' && (
          <label className="field" style={{ marginBottom: 14 }}>
            <span>Refund Amount ({currency})</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => { setAmount(e.target.value); setError(''); }}
              placeholder="0.00"
              disabled={submitting}
            />
            <small className="field-hint">Maximum {formatMoney(remainingMoney)}</small>
          </label>
        )}

        {limitError && <p className="refund-limit-error" role="alert">{limitError}</p>}

        {!denied && <label className="field" style={{ marginBottom: 14 }}>
          <span>Reason</span>
          <textarea
            rows={3}
            maxLength={255}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(''); }}
            placeholder="One pack arrived damaged"
            disabled={submitting}
            style={{ resize: 'vertical', minHeight: 70 }}
          />
          <small className="field-hint">{reason.length}/255 · This reason is shown to the customer by PayPal.</small>
        </label>}

        {error && <div className="auth-error" style={{ marginBottom: 14 }} role="alert">{error}</div>}

        <div className="modal-actions">
          <button data-modal-close type="button" className="btn ghost" onClick={onClose} disabled={submitting}>{denied ? 'Close' : 'Cancel'}</button>
          {!denied && <button type="button" className="btn primary" onClick={submit} disabled={submitting || !limitReady || !eligibility.eligible || Boolean(limitError)}>
            {submitting ? 'Submitting…' : mode === 'full' ? 'Refund Full Amount' : 'Submit Partial Refund'}
          </button>}
        </div>
      </div>
    </div>
  );
}
