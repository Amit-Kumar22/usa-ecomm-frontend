'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Loader2, Undo2, X } from 'lucide-react';
import IssueResolutionContext from './IssueResolutionContext';
import RefundLimitNotice from '../refunds/RefundLimitNotice';
import { useAuth } from '../../../context/AuthContext';
import { useIssueRefundable } from '../../../hooks/use-issues';
import { useRefundLimit } from '../../../hooks/use-refund-limit';
import { refundLimitError, refundRoleLimitMessage } from '../../../lib/refund-limit';
import { formatMoney } from '../../../lib/payments';
import { adminIssueService } from '../../../services/admin/admin-issue.service';
import {
  adminIssueErrorMessage,
  errorStatus,
  isIssueAlreadyDecided,
  issueResolutionMessage,
  MAX_ISSUE_NOTE_LENGTH,
  parseRefundAmount,
  validateIssueNote,
} from '../../../lib/issues';
import type { AdminIssue } from '../../../types/issue.types';
import type { IssueDecisionDraft } from './IssueDetailsDrawer';

interface IssueRefundModalProps {
  issue: AdminIssue | null;
  token: string | null;
  onClose: () => void;
  onResolved: (updated: AdminIssue, message: string) => void;
  /** Called when the report was decided meanwhile, so the list and details reload. */
  onStale?: () => void;
  /** Values from the inline decision form: the popup opens at its confirmation step. */
  draft?: IssueDecisionDraft | null;
}

interface FieldErrors {
  amount?: string;
  note?: string;
}

export default function IssueRefundModal({
  issue,
  token,
  onClose,
  onResolved,
  onStale,
  draft = null,
}: IssueRefundModalProps) {
  const { logout } = useAuth();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [reviewAmount, setReviewAmount] = useState<number | null>(null);
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const savingRef = useRef(false);
  const refundable = useIssueRefundable(issue);
  const remainingMinor = refundable.remainingMinor;
  const money = (minor: number) => formatMoney({ amount: (minor / 100).toFixed(2), amountMinor: minor, currency: refundable.currency });
  const roleLimit = useRefundLimit(Boolean(issue));
  const limitReady = roleLimit.status === 'ready';
  const typedAmount = parseRefundAmount(amount).amount;
  const limitError = refundLimitError(typedAmount === undefined ? null : Math.round(typedAmount * 100), refundable.currency, roleLimit.limit);
  const amountMessage = fieldErrors.amount || limitError;
  const nothingRefundable = remainingMinor !== null && remainingMinor <= 0;

  useEffect(() => {
    if (!issue) return;
    const ready = Boolean(draft?.note && draft.amount !== undefined);
    setAmount(draft?.amount !== undefined ? draft.amount.toFixed(2) : '');
    setNote(draft?.note ?? '');
    setReviewAmount(ready ? draft!.amount! : null);
    setStep(ready ? 'confirm' : 'form');
    setFieldErrors({});
    setError('');
    setSubmitting(false);
    savingRef.current = false;
  }, [issue]);

  useEffect(() => {
    if (!issue) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [issue, onClose]);

  if (!issue) return null;

  const handleClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const goToConfirm = () => {
    if (!limitReady) return;
    const parsed = parseRefundAmount(amount);
    const noteError = validateIssueNote(note);
    const nextErrors: FieldErrors = {};
    if (parsed.error) nextErrors.amount = parsed.error;
    else if (nothingRefundable) nextErrors.amount = 'Nothing is left to refund on this order.';
    else if (parsed.amount !== undefined && remainingMinor !== null && Math.round(parsed.amount * 100) > remainingMinor) {
      nextErrors.amount = `The most that can still be refunded on this order is ${money(remainingMinor)}.`;
    }
    if (!nextErrors.amount && limitError) nextErrors.amount = limitError;
    if (noteError) nextErrors.note = noteError;
    setFieldErrors(nextErrors);
    setError('');
    if (Object.keys(nextErrors).length > 0 || parsed.amount === undefined) return;
    setReviewAmount(parsed.amount);
    setStep('confirm');
  };

  const submit = async () => {
    if (savingRef.current || !limitReady) return;
    if (reviewAmount === null) {
      setStep('form');
      setError('Review the refund amount before submitting.');
      return;
    }
    const aboveLimit = refundLimitError(Math.round(reviewAmount * 100), refundable.currency, roleLimit.limit);
    if (aboveLimit) {
      setFieldErrors({ amount: aboveLimit });
      setStep('form');
      return;
    }
    const noteError = validateIssueNote(note);
    if (noteError) {
      setFieldErrors({ note: noteError });
      setStep('form');
      setError(noteError);
      return;
    }
    if (!token) {
      setError('Please sign in again to approve this refund.');
      return;
    }

    savingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const updated = await adminIssueService.approveIssueRefund(
        issue.issue.publicId,
        { amount: reviewAmount, note: note.trim() },
        token,
      );
      onResolved(updated, issueResolutionMessage(updated, 'refund'));
    } catch (cause: unknown) {
      setError(adminIssueErrorMessage(cause, 'Failed to approve the refund.'));
      // Back to the form with everything still filled in, so the amount can be corrected.
      if (refundRoleLimitMessage(cause)) {
        setStep('form');
        // The limit shown did not match the server's, so read it again.
        roleLimit.reload();
      }
      if (errorStatus(cause) === 401) logout();
      else if (isIssueAlreadyDecided(cause)) onStale?.();
    } finally {
      savingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop issue-modal-backdrop" onClick={handleClose}>
      <div
        className="modal issue-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-refund-title"
      >
        <div className="issue-modal-head">
          <div>
            <span className="issue-modal-eyebrow">Resolution · Refund</span>
            <h3 id="issue-refund-title">Approve Refund</h3>
            <p className="muted">Order {issue.orderNumber || '—'}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close refund dialog"
          >
            <X size={16} />
          </button>
        </div>

        <IssueResolutionContext issue={issue} />

        <RefundLimitNotice state={roleLimit} />

        {roleLimit.status === 'denied' ? (
          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={handleClose}>Close</button>
          </div>
        ) : step === 'form' ? (
          <>
            <label className={`field issue-modal-field ${amountMessage ? 'has-error' : ''}`}>
              <span className="issue-refund-label">
                Refund Amount (order currency) *
                {remainingMinor !== null && remainingMinor > 0 && (
                  <button
                    type="button"
                    className="issue-refund-full"
                    onClick={() => {
                      setAmount((remainingMinor / 100).toFixed(2));
                      setFieldErrors((current) => ({ ...current, amount: undefined }));
                    }}
                    disabled={submitting}
                  >
                    Refund full {money(remainingMinor)}
                  </button>
                )}
              </span>
              <input
                type="number"
                min="0.01"
                max={remainingMinor !== null && remainingMinor > 0 ? (remainingMinor / 100).toFixed(2) : undefined}
                step="0.01"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setFieldErrors((current) => ({ ...current, amount: undefined }));
                  setError('');
                }}
                placeholder="0.00"
                disabled={submitting}
                autoFocus
              />
              {amountMessage ? (
                <small className="field-hint shipping-field-error" role="alert">{amountMessage}</small>
              ) : (
                <small className="field-hint">
                  {refundable.loading
                    ? 'Checking the refundable balance on this order…'
                    : remainingMinor !== null
                      ? <>Still refundable on this order: <b>{money(remainingMinor)}</b>. Enter the full or a partial amount.</>
                      : 'Enter the full or partial amount to refund through PayPal. The refundable balance is not available to your role, so the server checks the limit.'}
                </small>
              )}
            </label>

            <label className={`field issue-modal-field ${fieldErrors.note ? 'has-error' : ''}`}>
              <span>Resolution Note *</span>
              <textarea
                rows={4}
                maxLength={MAX_ISSUE_NOTE_LENGTH}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setFieldErrors((current) => ({ ...current, note: undefined }));
                  setError('');
                }}
                placeholder="Sorry about this. We have refunded the damaged pack."
                disabled={submitting}
              />
              {fieldErrors.note ? (
                <small className="field-hint shipping-field-error">{fieldErrors.note}</small>
              ) : (
                <small className="field-hint">
                  {note.length}/{MAX_ISSUE_NOTE_LENGTH} · This note is shown to the customer.
                </small>
              )}
            </label>

            {refundable.pendingRefund && (
              <div className="shipping-inline-warning issue-modal-error">
                <AlertTriangle size={15} />
                <span>A refund on this order is still waiting for PayPal. The refundable balance may change once it completes.</span>
              </div>
            )}

            {error && <div className="auth-error issue-modal-error" role="alert">{error}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={handleClose} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn primary" onClick={goToConfirm} disabled={!limitReady || nothingRefundable || Boolean(limitError)}>
                <Undo2 size={15} /> Review Refund
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="issue-confirm-box">
              <span className="issue-confirm-icon"><Undo2 size={20} /></span>
              <h4>Confirm refund</h4>
              <p>
                You are about to refund <b>{reviewAmount?.toFixed(2)}</b> for order <b>{issue.orderNumber}</b>.
                This decision is final and will be sent to PayPal.
              </p>
              <div className="issue-confirm-summary">
                <div><span>Refund amount</span><b>{reviewAmount?.toFixed(2)}</b></div>
                {remainingMinor !== null && (
                  <div><span>Refundable before this</span><b>{money(remainingMinor)}</b></div>
                )}
                <div><span>Order</span><b>{issue.orderNumber || '—'}</b></div>
                <div><span>Issue type</span><b>{issue.issue.type.replace(/_/g, ' ')}</b></div>
              </div>
              <div className="issue-confirm-note">
                <span>Customer note</span>
                <p>{note.trim()}</p>
              </div>
            </div>

            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>PayPal processes this refund</b>
                <span>
                  If PayPal refuses the refund later, the order is flagged and administrators receive an email.
                  Do not close this window while the request is being submitted.
                </span>
              </div>
            </div>

            {error && (
              <div className="auth-error issue-modal-error">
                <AlertCircle size={15} /> {error}
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setStep('form');
                  setError('');
                }}
                disabled={submitting}
              >
                Back
              </button>
              <button type="button" className="btn primary" onClick={submit} disabled={submitting || !limitReady}>
                {submitting
                  ? <><Loader2 size={15} className="spin" /> Submitting Refund…</>
                  : <><Undo2 size={15} /> Confirm Refund</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
