'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  FileText,
  Image as ImageIcon,
  Package,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { formatDateTime, errorMessage, errorStatus } from '../../../lib/issues';
import { adminReviewService } from '../../../services/admin/admin-review.service';
import type { AdminReview } from '../../../types/review.types';
import AdminReviewPhotoGallery from './AdminReviewPhotoGallery';
import StaffName from '../StaffName';

function requestError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your admin session expired. Sign in again to view this review.';
  if (status === 403) return 'Your account does not have permission to view this review.';
  if (status === 404) return 'This review could not be found.';
  return errorMessage(cause, 'Could not load review details.');
}

function Value({ label, children, mono = false }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="admin-review-detail-field">
      <span>{label}</span>
      <b className={mono ? 'mono' : undefined}>{empty ? '—' : children}</b>
    </div>
  );
}

export default function AdminReviewDetailsDrawer({
  reviewId,
  token,
  refreshKey,
  onClose,
}: {
  reviewId: string | null;
  token: string | null;
  refreshKey: number;
  onClose: () => void;
}) {
  const [review, setReview] = useState<AdminReview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const loadReview = useCallback(async (signal?: AbortSignal) => {
    if (!reviewId) return;
    if (!token) {
      setError('Please sign in again to view review details.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await adminReviewService.getReview(reviewId, token, signal);
      if (!signal?.aborted) setReview(response);
    } catch (cause: unknown) {
      if (!signal?.aborted) setError(requestError(cause));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [reviewId, token]);

  useEffect(() => {
    if (!reviewId) {
      setReview(null);
      setError('');
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setReview(null);
    void loadReview(controller.signal);
    return () => controller.abort();
  }, [loadReview, refreshKey, reloadKey, reviewId]);

  useEffect(() => {
    if (!reviewId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, reviewId]);

  if (!reviewId) return null;

  return (
    <div className="payment-drawer-backdrop admin-review-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer admin-review-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Product review details"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Product Reviews</span>
            <h2>Review details</h2>
            {review && <span className={`badge admin-review-status is-${review.status.toLowerCase()}`}>{review.status}</span>}
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close review details">
            <X size={17} />
          </button>
        </header>

        <div className="payment-drawer-body admin-review-drawer-body">
          {loading && !review ? (
            <div className="admin-review-detail-state" aria-live="polite">
              <RefreshCw size={15} className="spin" /> Loading review details…
            </div>
          ) : error && !review ? (
            <div className="admin-review-detail-state is-error" role="alert">
              <AlertCircle size={15} /> {error}
              <button type="button" className="btn ghost small" onClick={() => setReloadKey((value) => value + 1)}>
                <RefreshCw size={13} /> Try again
              </button>
            </div>
          ) : review ? (
            <>
              {error && <div className="shipping-inline-warning"><AlertCircle size={14} /> {error}</div>}
              <section className="admin-review-detail-section">
                <h3><UserRound size={14} /> Customer information</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Customer">{review.authorName}</Value>
                  <Value label="User ID" mono>{review.userId}</Value>
                  <Value label="Order ID" mono>{review.orderId}</Value>
                  <Value label="Order number">{review.orderNumber}</Value>
                </div>
              </section>

              <section className="admin-review-detail-section">
                <h3><Package size={14} /> Product information</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Product">{review.productName}</Value>
                  <Value label="Product ID" mono>{review.productId}</Value>
                  <Value label="Product slug">{review.productSlug}</Value>
                </div>
              </section>

              <section className="admin-review-detail-section">
                <h3><FileText size={14} /> Review information</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Review ID" mono>{review.reviewId}</Value>
                  <Value label="Rating">{review.rating} / 5</Value>
                  <Value label="Status">
                    <span className={`badge admin-review-status is-${review.status.toLowerCase()}`}>{review.status}</span>
                    {review.deleted && <span className="badge admin-review-status is-deleted">Deleted</span>}
                  </Value>
                  <Value label="Submitted">{formatDateTime(review.submittedAt)}</Value>
                  <Value label="Moderated">{formatDateTime(review.moderatedAt)}</Value>
                  <Value label="Moderated by"><StaffName id={review.moderatedBy} /></Value>
                </div>
                <div className="admin-review-detail-body">
                  <b>{review.title || 'Untitled review'}</b>
                  <p>{review.body || 'No review description provided.'}</p>
                </div>
                {review.rejectionReason && (
                  <div className="admin-review-rejection-reason">
                    <b>Rejection reason</b>
                    <p>{review.rejectionReason}</p>
                  </div>
                )}
              </section>

              <section className="admin-review-detail-section">
                <h3><ImageIcon size={14} /> Customer photos <span>{review.photoIds.length}</span></h3>
                <AdminReviewPhotoGallery
                  reviewId={review.reviewId}
                  photoIds={review.photoIds ?? []}
                  token={token}
                />
              </section>

              {review.deleted && (
                <div className="admin-review-deleted-note">
                  <ShieldCheck size={14} /> This review is marked deleted by the backend.
                </div>
              )}
              <div className="admin-review-updated-note">
                <CalendarDays size={13} /> Status and moderation details come from the backend.
              </div>
            </>
          ) : (
            <div className="admin-review-detail-state is-error" role="alert">Review details are unavailable.</div>
          )}
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
