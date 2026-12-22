'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, PackageCheck, X } from 'lucide-react';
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

interface IssueReshipModalProps {
  issue: AdminIssue | null;
  token: string | null;
  onClose: () => void;
  onResolved: (updated: AdminIssue, message: string) => void;
  /** Called when the report was decided meanwhile, so the list and details reload. */
  onStale?: () => void;
  /** Values from the inline decision form: the popup opens at its confirmation step. */
  draft?: IssueDecisionDraft | null;
}

export default function IssueReshipModal({
  issue,
  token,
  onClose,
  onResolved,
  onStale,
  draft = null,
}: IssueReshipModalProps) {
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
    // The backend refuses /reship for size exchanges (409 ISSUE_NOT_ALLOWED); never send one.
    if (issue.issue.type === 'SIZE_EXCHANGE') {
      setError('Size exchange reports cannot be reshipped. Use Approve Exchange instead.');
      return;
    }
    const validation = validateIssueNote(note);
    if (validation) {
      setNoteError(validation);
      setStep('form');
      setError(validation);
      return;
    }
    if (!token) {
      setError('Please sign in again to approve this reshipment.');
      return;
    }

    savingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const updated = await adminIssueService.approveIssueReship(
        issue.issue.publicId,
        { note: note.trim() },
        token,
      );
      onResolved(updated, issueResolutionMessage(updated, 'reship'));
    } catch (cause: unknown) {
      setError(adminIssueErrorMessage(cause, 'Failed to approve the reshipment.'));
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
        className="modal issue-modal issue-reship-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-reship-title"
      >
        <div className="issue-modal-head">
          <div>
            <span className="issue-modal-eyebrow">Resolution · Replacement</span>
            <h3 id="issue-reship-title">Approve Reshipment</h3>
            <p className="muted">Order {issue.orderNumber || '—'}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close reshipment dialog"
          >
            <X size={16} />
          </button>
        </div>

        <IssueResolutionContext issue={issue} showPhotos />

        {step === 'form' ? (
          <>
            <label className={`field issue-modal-field ${noteError ? 'has-error' : ''}`}>
              <span>Resolution Note *</span>
              <textarea
                rows={4}
                maxLength={MAX_ISSUE_NOTE_LENGTH}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError('');
                  setError('');
                }}
                placeholder="Sorry about this. A new pack is on its way."
                disabled={submitting}
                autoFocus
              />
              {noteError ? (
                <small className="field-hint shipping-field-error">{noteError}</small>
              ) : (
                <small className="field-hint">
                  {note.length}/{MAX_ISSUE_NOTE_LENGTH} · The customer sees this note with the replacement decision.
                </small>
              )}
            </label>

            <div className="issue-process-note">
              <PackageCheck size={17} />
              <span>
                The backend reserves stock for the reported items and sends the replacement parcel through the
                same warehouse and shipping workflow as the original order.
              </span>
            </div>

            {error && <div className="auth-error issue-modal-error">{error}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={handleClose} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn primary" onClick={goToConfirm}>
                <PackageCheck size={15} /> Review Reshipment
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="issue-confirm-box">
              <span className="issue-confirm-icon is-blue"><PackageCheck size={20} /></span>
              <h4>Confirm replacement</h4>
              <p>
                You are about to approve a replacement for <b>{issue.orderNumber}</b>. The backend will reserve
                stock and return the order to the warehouse workflow.
              </p>
              <div className="issue-confirm-note">
                <span>Customer note</span>
                <p>{note.trim()}</p>
              </div>
            </div>

            <div className="review-alert">
              <AlertCircle size={18} />
              <div>
                <b>Inventory is handled by the backend</b>
                <span>
                  No stock is deducted or reserved from the frontend. The replacement parcel follows the same
                  shipping steps as the original parcel.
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
              <button type="button" className="btn primary" onClick={submit} disabled={submitting}>
                {submitting
                  ? <><Loader2 size={15} className="spin" /> Approving Reshipment…</>
                  : <><PackageCheck size={15} /> Confirm Reshipment</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
