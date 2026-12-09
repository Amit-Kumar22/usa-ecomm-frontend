import { apiFetch, apiFetchBlob } from '../../lib/api';
import { photoErrorFromBlob } from '../../lib/issue-photo';
import type { AdminReview, AdminReviewQuery, RejectReviewRequest, ReviewPage } from '../../types/review.types';

const BASE = '/api/v1/admin/reviews';

export const adminReviewService = {
  getReviews(params: AdminReviewQuery, token: string, signal?: AbortSignal) {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.productId?.trim()) query.set('productId', params.productId.trim());
    if (params.rating) query.set('rating', String(params.rating));
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    return apiFetch<ReviewPage<AdminReview>>(
      `${BASE}?${query.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  getReview(reviewId: string, token: string, signal?: AbortSignal) {
    return apiFetch<AdminReview>(
      `${BASE}/${encodeURIComponent(reviewId)}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  approve(reviewId: string, token: string) {
    return apiFetch<AdminReview>(
      `${BASE}/${encodeURIComponent(reviewId)}/approve`,
      { method: 'POST' },
      token,
    );
  },

  reject(reviewId: string, payload: RejectReviewRequest, token: string) {
    return apiFetch<AdminReview>(
      `${BASE}/${encodeURIComponent(reviewId)}/reject`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  async getPhoto(reviewId: string, photoId: string, token: string, signal?: AbortSignal) {
    const blob = await apiFetchBlob(
      `${BASE}/${encodeURIComponent(reviewId)}/photos/${encodeURIComponent(photoId)}`,
      { cache: 'no-store', signal },
      token,
    );
    const error = await photoErrorFromBlob(blob);
    if (error) throw new Error(error);
    return blob;
  },
};
