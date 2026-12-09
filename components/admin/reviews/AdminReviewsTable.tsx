'use client';

import React from 'react';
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
      <div className="table-wrap admin-reviews-table-wrap">
        <table className="data-table admin-reviews-table">
          <thead>
            <tr>
              <th>Review ID</th>
              <th>Customer</th>
              <th>Product</th>
              <th>Order</th>
              <th>Rating</th>
              <th>Review title</th>
              <th>Review date</th>
              <th>Status</th>
              <th>Moderated by</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, row) => (
                <tr key={`review-skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 2 || column === 5 ? 116 : 62, height: 10 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : reviews.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty admin-review-empty">
                    <span className="payment-empty-icon"><MessageSquareText size={20} /></span>
                    <b>{searching ? 'No reviews match this page search' : 'No product reviews found'}</b>
                    <span>{searching ? 'Try another search or clear the current-page search.' : 'Change filters or refresh to check again.'}</span>
                  </div>
                </td>
              </tr>
            ) : reviews.map((review) => {
              const canApprove = !review.deleted && review.status === 'PENDING';
              const canReject = !review.deleted && (review.status === 'PENDING' || review.status === 'APPROVED');
              return (
                <tr key={review.reviewId}>
                  <td><span className="mono" title={review.reviewId}>{shortId(review.reviewId, 12)}</span></td>
                  <td>
                    <div className="admin-review-customer-cell">
                      <b>{review.authorName || 'Customer unavailable'}</b>
                      <small className="mono" title={review.userId}>{shortId(review.userId, 10)}</small>
                    </div>
                  </td>
                  <td>
                    <div className="admin-review-product-cell">
                      <b>{review.productName || 'Product unavailable'}</b>
                      <small className="mono" title={review.productId}>{shortId(review.productId, 11)}</small>
                    </div>
                  </td>
                  <td><span className="mono" title={review.orderNumber}>{review.orderNumber || '—'}</span></td>
                  <td><span className="admin-review-rating">{review.rating}<b>★</b></span></td>
                  <td><span className="admin-review-title-cell" title={review.title}>{review.title || 'Untitled review'}</span></td>
                  <td>{formatDateShort(review.submittedAt)}</td>
                  <td>
                    <span className={`badge admin-review-status is-${statusTone(review.status)}`}>{review.status}</span>
                    {review.deleted && <span className="badge admin-review-status is-deleted">Deleted</span>}
                  </td>
                  <td>{review.moderatedBy || '—'}</td>
                  <td>
                    <div className="row-actions admin-review-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="View review details"
                        aria-label={`View review ${review.reviewId}`}
                        onClick={() => onView(review)}
                      >
                        <Eye size={14} />
                      </button>
                      {canApprove && (
                        <button
                          type="button"
                          className="icon-btn admin-review-approve-action"
                          title="Approve review"
                          aria-label={`Approve review ${review.reviewId}`}
                          onClick={() => onApprove(review)}
                        >
                          <Check size={14} />
                        </button>
                      )}
                      {canReject && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          title={review.status === 'APPROVED' ? 'Reject / hide approved review' : 'Reject review'}
                          aria-label={`Reject or hide review ${review.reviewId}`}
                          onClick={() => onReject(review)}
                        >
                          {review.status === 'APPROVED' ? <EyeOff size={14} /> : <XCircle size={14} />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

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
          <span>Page {totalPages === 0 ? 0 : page + 1} of {totalPages}</span>
          <button type="button" className="btn ghost small" onClick={() => onPageChange(page + 1)} disabled={page + 1 >= totalPages || loading}>
            Next <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </>
  );
}
