'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, MessageSquareText, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage, errorStatus } from '../../../lib/issues';
import { adminReviewService } from '../../../services/admin/admin-review.service';
import type { AdminReview, AdminReviewQuery, ReviewPage } from '../../../types/review.types';
import AdminReviewDetailsDrawer from './AdminReviewDetailsDrawer';
import AdminReviewFilters, { type AdminReviewFilterValues } from './AdminReviewFilters';
import AdminReviewsTable from './AdminReviewsTable';
import ApproveReviewModal from './ApproveReviewModal';
import RejectReviewModal from './RejectReviewModal';

const EMPTY_FILTERS: AdminReviewFilterValues = {
  search: '',
  status: '',
  productId: '',
  rating: '',
};
const DEFAULT_SIZE = 20;

function isFiltered(filters: AdminReviewFilterValues): boolean {
  return Boolean(filters.search.trim() || filters.status || filters.productId.trim() || filters.rating);
}

function listError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your admin session expired. Sign in again to manage product reviews.';
  if (status === 403) return 'Your account does not have permission to manage product reviews.';
  if (status === 404) return 'The product review list is unavailable.';
  return errorMessage(cause, 'Could not load product reviews.');
}

export default function AdminReviewsManager() {
  const { accessToken, isAdmin, logout } = useAuth();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [refreshKey, setRefreshKey] = useState(0);
  const [reviewPage, setReviewPage] = useState<ReviewPage<AdminReview> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draftFilters, setDraftFilters] = useState<AdminReviewFilterValues>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<AdminReviewFilterValues>(EMPTY_FILTERS);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<AdminReview | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminReview | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setReviewPage(null);
      setLoading(false);
      setError('Please sign in to manage product reviews.');
      return;
    }

    const controller = new AbortController();
    const params: AdminReviewQuery = {
      status: filters.status,
      productId: filters.productId.trim(),
      rating: filters.rating,
      page,
      size,
    };
    setLoading(true);
    setError('');
    adminReviewService.getReviews(params, accessToken, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) {
          setReviewPage(response);
          if (response.page !== page) setPage(response.page);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          if (errorStatus(cause) === 401) logout();
          setError(listError(cause));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, filters.productId, filters.rating, filters.status, logout, page, refreshKey, size]);

  useEffect(() => {
    if (loading || !reviewPage) return;
    if (reviewPage.totalPages === 0 && page !== 0) setPage(0);
    else if (reviewPage.totalPages > 0 && page >= reviewPage.totalPages) setPage(reviewPage.totalPages - 1);
  }, [loading, page, reviewPage]);

  const applyFilters = () => {
    setPage(0);
    setFilters({ ...draftFilters });
  };

  const clearFilters = () => {
    setDraftFilters({ ...EMPTY_FILTERS });
    setFilters({ ...EMPTY_FILTERS });
    setPage(0);
  };

  const refresh = () => setRefreshKey((key) => key + 1);

  const filteredReviews = useMemo(() => {
    const query = filters.search.trim().toLocaleLowerCase();
    if (!query) return reviewPage?.content ?? [];
    return (reviewPage?.content ?? []).filter((review) => [
      review.reviewId,
      review.authorName,
      review.userId,
      review.productName,
      review.productId,
      review.orderNumber,
      review.title,
      review.body,
      review.status,
      review.moderatedBy,
      review.rejectionReason,
    ].some((value) => value?.toLocaleLowerCase().includes(query)));
  }, [filters.search, reviewPage?.content]);

  const hasActiveFilters = useMemo(() => isFiltered(filters), [filters]);
  const moderationCompleted = useCallback((review: AdminReview, action: 'approve' | 'reject') => {
    setApproveTarget(null);
    setRejectTarget(null);
    showToast(
      'success',
      action === 'approve'
        ? `Review ${review.reviewId} is now ${review.status}.`
        : review.status === 'REJECTED'
          ? 'Review rejected and hidden from the public product page.'
          : `Review ${review.reviewId} was rejected.`,
    );
    setRefreshKey((key) => key + 1);
  }, [showToast]);

  return (
    <>
      <div className="issues-page-head admin-reviews-page-head">
        <div>
          <span className="issues-eyebrow">Catalog Moderation</span>
          <h1 className="page-title">Product Reviews</h1>
          <p className="page-sub">Review customer feedback and moderate what appears publicly on product pages.</p>
        </div>
        <div className="issues-page-actions">
          <Link href="/admin/orders" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Orders
          </Link>
          <button type="button" className="btn ghost small" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      <AdminReviewFilters
        values={draftFilters}
        onChange={setDraftFilters}
        onSubmit={applyFilters}
        onClear={clearFilters}
        loading={loading}
        hasActiveFilters={hasActiveFilters}
      />

      {error && (
        <div className="auth-error admin-reviews-error" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={refresh}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      {!isAdmin && !error && (
        <div className="auth-error admin-reviews-error" role="alert">
          <AlertCircle size={15} /> Product review moderation requires an administrator account.
        </div>
      )}

      <div className="panel admin-reviews-panel">
        <div className="panel-head admin-reviews-panel-head">
          <h3><MessageSquareText size={16} /> Customer Reviews</h3>
          <span className="muted">
            {filters.status === 'PENDING'
              ? 'Pending reviews: oldest first'
              : filters.status === 'APPROVED' || filters.status === 'REJECTED'
                ? `${filters.status.charAt(0)}${filters.status.slice(1).toLowerCase()} reviews: newest first`
                : 'Backend order preserved: pending oldest first; moderated reviews newest first'}
          </span>
        </div>
        <AdminReviewsTable
          reviews={filteredReviews}
          loading={loading}
          page={reviewPage?.page ?? page}
          size={reviewPage?.size ?? size}
          totalElements={reviewPage?.totalElements ?? 0}
          totalPages={reviewPage?.totalPages ?? 0}
          matchingCount={filteredReviews.length}
          searching={Boolean(filters.search.trim())}
          onPageChange={setPage}
          onSizeChange={(value) => {
            setSize(value);
            setPage(0);
          }}
          onView={(review) => setSelectedReviewId(review.reviewId)}
          onApprove={setApproveTarget}
          onReject={setRejectTarget}
        />
      </div>

      <AdminReviewDetailsDrawer
        reviewId={selectedReviewId}
        token={accessToken}
        refreshKey={refreshKey}
        onClose={() => setSelectedReviewId(null)}
      />

      <ApproveReviewModal
        review={approveTarget}
        token={accessToken}
        onClose={() => setApproveTarget(null)}
        onApproved={(review) => moderationCompleted(review, 'approve')}
      />
      <RejectReviewModal
        review={rejectTarget}
        token={accessToken}
        onClose={() => setRejectTarget(null)}
        onRejected={(review) => moderationCompleted(review, 'reject')}
      />

      {toast && (
        <div className={`toast ${toast.type} admin-review-toast`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}
