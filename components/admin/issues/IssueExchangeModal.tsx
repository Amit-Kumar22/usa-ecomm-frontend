'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Loader2, Repeat2, X } from 'lucide-react';
import IssueResolutionContext from './IssueResolutionContext';
import { useAuth } from '../../../context/AuthContext';
import { adminIssueService } from '../../../services/admin/admin-issue.service';
import {
  adminIssueErrorMessage,
  canTakeIssueAction,
  errorStatus,
  isIssueAlreadyDecided,
  issueResolutionMessage,
  MAX_ISSUE_NOTE_LENGTH,
  validateIssueNote,
} from '../../../lib/issues';
import type { AdminIssue } from '../../../types/issue.types';
import type { IssueDecisionDraft } from './IssueDetailsDrawer';

interface IssueExchangeModalProps {
  issue: AdminIssue | null;
  token: string | null;
  onClose: () => void;
  onResolved: (updated: AdminIssue, message: string) => void;
  /** Called when the report was decided meanwhile, so the list and details reload. */
  onStale?: () => void;
  /** Values from the inline decision form: the popup opens at its confirmation step. */
  draft?: IssueDecisionDraft | null;
}

/** Approves a SIZE_EXCHANGE report through POST /admin/issues/{issueId}/exchange. */
export default function IssueExchangeModal({
  issue,
  token,
  onClose,
  onResolved,
  onStale,
  draft = null,
}: IssueExchangeModalProps) {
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

  const allowed = canTakeIssueAction(issue.issue, 'exchange');
  const exchanges = issue.issue.items.filter((item) => item.exchange);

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
    if (!allowed) {
      setError('Only open size exchange reports can be approved as an exchange.');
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
      setError('Please sign in again to approve this exchange.');
      return;
    }

    savingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const updated = await adminIssueService.approveIssueExchange(
        issue.issue.publicId,
        { note: note.trim() },
        token,
      );
      onResolved(updated, issueResolutionMessage(updated, 'exchange'));
    } catch (cause: unknown) {
      setError(adminIssueErrorMessage(cause, 'Failed to approve the size exchange.'));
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
        className="modal issue-modal issue-exchange-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-exchange-title"
      >
        <div className="issue-modal-head">
          <div>
            <span className="issue-modal-eyebrow">Resolution · Size exchange</span>
            <h3 id="issue-exchange-title">Approve Size Exchange</h3>
            <p className="muted">Order {issue.orderNumber || '—'}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close exchange dialog"
          >
            <X size={16} />
          </button>
        </div>

        <IssueResolutionContext issue={issue} showPhotos={issue.issue.photoIds.length > 0} />

        <div className="issue-exchange-summary" aria-label="Requested sizes">
          {exchanges.length === 0 ? (
            <p className="muted">The report does not list the requested sizes.</p>
          ) : exchanges.map((item, index) => (
            <div className="issue-exchange-line" key={`${item.variantId}-${index}`}>
              <b>{item.quantity}× {item.productName || 'Item'}</b>
              <span>
                <span className="issue-exchange-from">{item.variantName || '—'}{item.sku ? <small className="mono">{item.sku}</small> : null}</span>
                <ArrowRight size={13} aria-hidden="true" />
                <span className="issue-exchange-to">{item.exchange?.variantName || '—'}{item.exchange?.sku ? <small className="mono">{item.exchange.sku}</small> : null}</span>
              </span>
              {item.exchange?.variantId && (
                <small className="issue-exchange-variant-id">
                  Exchange variant ID <span className="mono" title={item.exchange.variantId}>{item.exchange.variantId}</span>
                </small>
              )}
            </div>
          ))}
        </div>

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
                placeholder="Your new size is on its way. Please keep the original item, or return it using the label we will email you."
                disabled={submitting}
                autoFocus
              />
              {noteError ? (
                <small className="field-hint shipping-field-error">{noteError}</small>
              ) : (
                <small className="field-hint">
                  {note.length}/{MAX_ISSUE_NOTE_LENGTH} · The customer sees this note. Say how the original item comes back, if at all.
                </small>
              )}
            </label>

            <div className="issue-process-note">
              <Repeat2 size={17} />
              <span>
                The backend holds stock for the requested sizes and returns the order to the warehouse list. The new
                parcel follows the normal fulfilment steps, with the customs value of the original item.
              </span>
            </div>

            {error && <div className="auth-error issue-modal-error">{error}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={handleClose} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn primary" onClick={goToConfirm} disabled={!allowed}>
                <Repeat2 size={15} /> Review Exchange
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="issue-confirm-box">
              <span className="issue-confirm-icon is-blue"><Repeat2 size={20} /></span>
              <h4>Confirm size exchange</h4>
              <p>
                You are about to approve the size exchange for <b>{issue.orderNumber}</b>. Stock for the new sizes
                will be held and the order goes back to the warehouse workflow.
              </p>
              <div className="issue-confirm-note">
                <span>Customer note</span>
                <p>{note.trim()}</p>
              </div>
            </div>

            {error && (
              <div className="auth-error issue-modal-error" role="alert">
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
              <button type="button" className="btn primary" onClick={submit} disabled={submitting || !allowed} aria-busy={submitting || undefined}>
                {submitting
                  ? <><Loader2 size={15} className="spin" /> Approving Exchange…</>
                  : <><Repeat2 size={15} /> Confirm Exchange</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
