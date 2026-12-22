'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, X, XCircle } from 'lucide-react';
import IssueResolutionContext from './IssueResolutionContext';
import { useAuth } from '../../../context/AuthContext';
import { adminIssueService } from '../../../services/admin/admin-issue.service';
import {
  adminIssueErrorMessage,
  errorStatus,
  isIssueAlreadyDecided,
  issueResolutionMessage,
  MAX_ISSUE_NOTE_LENGTH,
  validateIssueNote,
} from '../../../lib/issues';
import type { AdminIssue } from '../../../types/issue.types';
import type { IssueDecisionDraft } from './IssueDetailsDrawer';

interface IssueRejectModalProps {
  issue: AdminIssue | null;
  token: string | null;
  onClose: () => void;
  onResolved: (updated: AdminIssue, message: string) => void;
  /** Called when the report was decided meanwhile, so the list and details reload. */
  onStale?: () => void;
  /** Values from the inline decision form: the popup opens at its confirmation step. */
  draft?: IssueDecisionDraft | null;
}

export default function IssueRejectModal({
  issue,
  token,
  onClose,
  onResolved,
  onStale,
  draft = null,
}: IssueRejectModalProps) {
  const { logout } = useAuth();
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [noteError, setNoteError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!issue) return;
    setNote(draft?.note ?? '');
    setStep(draft?.note ? 'confirm' : 'form');
    setNoteError('');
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
    const validation = validateIssueNote(note);
    setNoteError(validation ?? '');
    setError('');
    if (validation) return;
    setStep('confirm');
  };

  const submit = async () => {
    if (savingRef.current) return;
    const validation = validateIssueNote(note);
    if (validation) {
      setNoteError(validation);
      setStep('form');
      setError(validation);
      return;
    }
    if (!token) {
      setError('Please sign in again to reject this issue.');
      return;
    }

    savingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const updated = await adminIssueService.rejectIssue(
        issue.issue.publicId,
        { note: note.trim() },
        token,
      );
      onResolved(updated, issueResolutionMessage(updated, 'reject'));
    } catch (cause: unknown) {
      setError(adminIssueErrorMessage(cause, 'Failed to reject this issue.'));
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
        className="modal issue-modal issue-reject-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-reject-title"
      >
        <div className="issue-modal-head">
          <div>
            <span className="issue-modal-eyebrow is-danger">Resolution · Reject</span>
            <h3 id="issue-reject-title">Reject Issue</h3>
            <p className="muted">Order {issue.orderNumber || '—'}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close rejection dialog"
          >
            <X size={16} />
          </button>
        </div>

        <IssueResolutionContext issue={issue} />

        {step === 'form' ? (
          <>
            <div className="issue-reject-context">
              <div><span>Issue ID</span><b className="mono" title={issue.issue.publicId}>{issue.issue.publicId}</b></div>
              <div><span>Order Number</span><b>{issue.orderNumber || '—'}</b></div>
            </div>

            <label className={`field issue-modal-field ${noteError ? 'has-error' : ''}`}>
              <span>Rejection Reason / Resolution Note *</span>
              <textarea
                rows={4}
                maxLength={MAX_ISSUE_NOTE_LENGTH}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError('');
                  setError('');
                }}
                placeholder="Sorry about this. The reported damage is not covered by our replacement policy."
                disabled={submitting}
                autoFocus
              />
              {noteError ? (
                <small className="field-hint shipping-field-error">{noteError}</small>
              ) : (
                <small className="field-hint">
                  {note.length}/{MAX_ISSUE_NOTE_LENGTH} · This reason is shown to the customer.
                </small>
              )}
            </label>

            <div className="issue-process-note is-warning">
              <AlertCircle size={17} />
              <span>
                The customer can report these items again within the allowed reporting period. Do not treat
                this rejection as a permanent block.
              </span>
            </div>

            {error && <div className="auth-error issue-modal-error">{error}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={handleClose} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn primary shipping-danger-btn" onClick={goToConfirm}>
                <XCircle size={15} /> Review Rejection
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="issue-confirm-box">
              <span className="issue-confirm-icon is-danger"><XCircle size={20} /></span>
              <h4>Confirm rejection</h4>
              <p>
                You are about to reject the issue for order <b>{issue.orderNumber}</b>. This decision is final
                for this report, but the customer may submit a new report within the reporting period.
              </p>
              <div className="issue-confirm-note">
                <span>Customer note</span>
                <p>{note.trim()}</p>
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
              <button
                type="button"
                className="btn primary shipping-danger-btn"
                onClick={submit}
                disabled={submitting}
              >
                {submitting
                  ? <><Loader2 size={15} className="spin" /> Rejecting Issue…</>
                  : <><XCircle size={15} /> Confirm Rejection</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
