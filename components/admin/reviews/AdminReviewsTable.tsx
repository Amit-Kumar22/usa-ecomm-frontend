'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  MessageSquareText,
  XCircle,
} from 'lucide-react';
import { formatDateShort, shortId } from '../../../lib/issues';
import type { AdminReview } from '../../../types/review.types';

const COLUMN_COUNT = 10;

interface AdminReviewsTableProps {
  reviews: AdminReview[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  matchingCount: number;
  searching: boolean;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (review: AdminReview) => void;
  onApprove: (review: AdminReview) => void;
  onReject: (review: AdminReview) => void;
}

function statusTone(status: string): string {
  if (status === 'PENDING') return 'pending';
  if (status === 'APPROVED') return 'approved';
  if (status === 'REJECTED') return 'rejected';
  return 'other';
}

export default function AdminReviewsTable({
  reviews,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  matchingCount,
  searching,
  onPageChange,
  onSizeChange,
  onView,
  onApprove,
  onReject,
}: AdminReviewsTableProps) {
  return (
    <>
      {loading ? (
        <div className="admin-review-card-list">
          {Array.from({ length: 5 }).map((_, row) => (
            <div className="admin-review-card admin-review-card-loading" key={`review-skeleton-${row}`}>
              <span className="skeleton" style={{ width: 54, height: 54, borderRadius: 8 }} />
              <div>
                <span className="skeleton" style={{ width: 180, height: 12, display: 'block', marginBottom: 8 }} />
                <span className="skeleton" style={{ width: 260, height: 11, display: 'block' }} />
              </div>
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="payment-empty admin-review-empty">
          <span className="payment-empty-icon"><MessageSquareText size={20} /></span>
          <b>{searching ? 'No reviews match this page search' : 'No product reviews found'}</b>
          <span>{searching ? 'Try another search or clear the current-page search.' : 'Change filters or refresh to check again.'}</span>
        </div>
      ) : (
        <div className="admin-review-card-list">
          {reviews.map((review) => {
            const canApprove = !review.deleted && review.status === 'PENDING';
            const canReject = !review.deleted && (review.status === 'PENDING' || review.status === 'APPROVED');
            return (
              <article className="admin-review-card" key={review.reviewId}>
                <button
                  type="button"
                  className="admin-review-photo"
                  onClick={() => onView(review)}
                  title="View review details"
                  aria-label={`View review ${review.reviewId}`}
                >
                  {review.photoIds?.length ? <span>{review.photoIds.length}</span> : null}
                </button>
                <button type="button" className="admin-review-content" onClick={() => onView(review)}>
                  <div className="admin-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                    {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                  </div>
                  <div className="admin-review-meta">
                    <b>{review.title || 'Untitled review'}</b>
                    <span>by {review.authorName || 'Customer'} · {formatDateShort(review.submittedAt)}</span>
                  </div>
                  {review.body && <p>{review.body}</p>}
                  <small>
                    {review.productName || 'Product unavailable'}
                    {review.orderNumber ? ` · ${review.orderNumber}` : ''}
                  </small>
                </button>
                <div className="admin-review-card-actions">
                  {canApprove && (
                    <button type="button" className="btn primary small" onClick={() => onApprove(review)}>
                      Approve
                    </button>
                  )}
                  {canReject && (
                    <button type="button" className="btn ghost small admin-review-reject" onClick={() => onReject(review)}>
                      Reject
                    </button>
                  )}
                  {!canApprove && !canReject && (
                    <button type="button" className="btn ghost small" onClick={() => onView(review)}>
                      <Eye size={13} /> View
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="payment-pagination admin-review-pagination">
        <div>
          {searching ? (
            <>Showing <b>{matchingCount}</b> matching reviews on this page out of <b>{totalElements}</b> total</>
          ) : (
            <>Showing <b>{totalElements === 0 ? 0 : page * size + 1}</b>–<b>{Math.min((page + 1) * size, totalElements)}</b> of <b>{totalElements}</b> reviews</>
          )}
        </div>
        <div className="admin-review-pagination-actions">
          <select value={size} onChange={(event) => onSizeChange(Number(event.target.value))} aria-label="Reviews per page">
            {[10, 20, 50, 100].map((value) => <option key={value} value={value}>{value} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" onClick={() => onPageChange(page - 1)} disabled={page <= 0 || loading}>
            <ChevronLeft size={13} /> Prev
          </button>
          <span><PageSummary loading={loading} total={totalElements}>Page {page + 1} of {totalPages}</PageSummary></span>
          <button type="button" className="btn ghost small" onClick={() => onPageChange(page + 1)} disabled={page + 1 >= totalPages || loading}>
            Next <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </>
  );
}
