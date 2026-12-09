'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { errorMessage, errorStatus } from '../../../lib/issues';
import { adminReviewService } from '../../../services/admin/admin-review.service';
import type { AdminReview } from '../../../types/review.types';

interface ApproveReviewModalProps {
  review: AdminReview | null;
  token: string | null;
  onClose: () => void;
  onApproved: (review: AdminReview) => void;
}

function approveError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your admin session expired. Sign in again to approve reviews.';
  if (status === 403) return 'Your account does not have permission to approve reviews.';
  if (status === 404) return 'This review no longer exists.';
  return errorMessage(cause, 'Could not approve this review.');
}

export default function ApproveReviewModal({
  review,
  token,
  onClose,
  onApproved,
}: ApproveReviewModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);

  useEffect(() => {
    if (!review) return;
    setSaving(false);
    setError('');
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

  const approve = async () => {
    if (savingRef.current || review.status !== 'PENDING' || review.deleted) return;
    if (!token) {
      setError('Please sign in again before approving this review.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const updated = await adminReviewService.approve(review.reviewId, token);
      onApproved(updated);
    } catch (cause: unknown) {
      setError(approveError(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop admin-review-modal-backdrop" onClick={() => !saving && onClose()}>
      <section
        className="modal admin-review-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-review-approve-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="admin-review-modal-head">
          <span className="admin-review-modal-icon is-success"><CheckCircle2 size={17} /></span>
          <button type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close dialog">
            <X size={15} />
          </button>
        </header>
        <h2 id="admin-review-approve-title">Approve this review?</h2>
        <p>
          “{review.title || 'Untitled review'}” for <b>{review.productName}</b> will become publicly visible and count toward the product rating.
        </p>
        {error && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="admin-review-modal-actions">
          <button type="button" className="btn ghost small" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn primary small" onClick={() => void approve()} disabled={saving}>
            {saving ? <><Loader2 size={14} className="spin" /> Approving…</> : 'Approve review'}
          </button>
        </div>
      </section>
    </div>
  );
}
