'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, X, XCircle } from 'lucide-react';
import { errorMessage, errorStatus } from '../../../lib/issues';
import { adminReviewService } from '../../../services/admin/admin-review.service';
import type { AdminReview } from '../../../types/review.types';

interface RejectReviewModalProps {
  review: AdminReview | null;
  token: string | null;
  onClose: () => void;
  onRejected: (review: AdminReview) => void;
}

function rejectError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your admin session expired. Sign in again to reject reviews.';
  if (status === 403) return 'Your account does not have permission to reject reviews.';
  if (status === 404) return 'This review no longer exists.';
  return errorMessage(cause, 'Could not reject this review.');
}

export default function RejectReviewModal({
  review,
  token,
  onClose,
  onRejected,
}: RejectReviewModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!review) return;
    setReason('');
    setError('');
    setSaving(false);
    savingRef.current = false;
  }, [review]);

  useEffect(() => {
    if (!review) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, review]);

  if (!review) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || review.deleted || (review.status !== 'PENDING' && review.status !== 'APPROVED')) return;
    if (reason.trim().length < 5) {
      setError('Enter a meaningful reason of at least 5 characters.');
      return;
    }
    if (reason.trim().length > 500) {
      setError('The reason must be 500 characters or fewer.');
      return;
    }
    if (!token) {
      setError('Please sign in again before rejecting this review.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const updated = await adminReviewService.reject(review.reviewId, { reason: reason.trim() }, token);
      onRejected(updated);
    } catch (cause: unknown) {
      setError(rejectError(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop admin-review-modal-backdrop" onClick={() => !saving && onClose()}>
      <form
        className="modal admin-review-reject-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-review-reject-title"
        onSubmit={(event) => void submit(event)}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="admin-review-modal-head">
          <div>
            <span className="admin-review-modal-icon is-danger"><XCircle size={17} /></span>
            <h2 id="admin-review-reject-title">{review.status === 'APPROVED' ? 'Hide approved review' : 'Reject review'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close dialog">
            <X size={15} />
          </button>
        </header>
        <p>
          This review will be hidden from the public product page. The customer will see your reason and may edit and resubmit it.
        </p>
        <label className="field admin-review-reason-field">
          <span>Reason shown to customer <b>*</b></span>
          <textarea
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError('');
            }}
            maxLength={500}
            rows={4}
            placeholder="Please remove personal contact information from your review."
            autoFocus
            disabled={saving}
          />
          <small>{reason.length}/500 · At least 5 non-space characters</small>
        </label>
        {error && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="admin-review-modal-actions">
          <button type="button" className="btn ghost small" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary small admin-review-danger-button" disabled={saving}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Reject / Hide'}
          </button>
        </div>
      </form>
    </div>
  );
}
