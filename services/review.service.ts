import { apiFetch, apiFetchBlob, apiUploadWithProgress } from '../lib/api';
import { photoErrorFromBlob } from '../lib/issue-photo';
import type {
  CustomerReview,
  PublicReview,
  ReviewEligibility,
  ReviewPage,
  ReviewPhoto,
  ReviewRequest,
  ReviewableProduct,
} from '../types/review.types';

const reviewsPath = '/api/v1/me/reviews';

export const reviewService = {
  getEligibility(productId: string, token: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ productId });
    return apiFetch<ReviewEligibility>(
      `/api/v1/me/reviews/eligibility?${params.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  getReviewableProducts(token: string, signal?: AbortSignal) {
    return apiFetch<ReviewableProduct[]>(
      '/api/v1/me/reviewable-products',
      { cache: 'no-store', signal },
      token,
    );
  },

  getMyReviews(page: number, size: number, token: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    return apiFetch<ReviewPage<CustomerReview>>(
      `${reviewsPath}?${params.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  getPublicReviews(slug: string, page: number, size: number, signal?: AbortSignal) {
    const params = new URLSearchParams({
      page: String(page),
      size: String(size),
      sort: 'NEWEST',
    });
    return apiFetch<ReviewPage<PublicReview>>(
      `/api/v1/public/catalog/products/${encodeURIComponent(slug)}/reviews?${params.toString()}`,
      { cache: 'no-store', signal },
    );
  },

  createReview(payload: ReviewRequest, token: string) {
    return apiFetch<CustomerReview>(
      reviewsPath,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateReview(reviewId: string, payload: ReviewRequest, token: string) {
    return apiFetch<CustomerReview>(
      `${reviewsPath}/${encodeURIComponent(reviewId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },

  deleteReview(reviewId: string, token: string) {
    return apiFetch<void>(
      `${reviewsPath}/${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' },
      token,
    );
  },

  async uploadPhoto(
    file: File,
    token: string,
    onProgress: (loaded: number, total: number) => void,
    signal?: AbortSignal,
  ) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiUploadWithProgress<ReviewPhoto>(
      '/api/v1/me/review-photos',
      formData,
      token,
      onProgress,
      signal,
    );
    if (!response?.photoId) {
      throw new Error('The photo service did not return a photo ID.');
    }
    return response;
  },

  async getMyPhoto(photoId: string, token: string, signal?: AbortSignal) {
    const blob = await apiFetchBlob(
      `/api/v1/me/review-photos/${encodeURIComponent(photoId)}`,
      { cache: 'no-store', signal },
      token,
    );
    const error = await photoErrorFromBlob(blob);
    if (error) throw new Error(error);
    return blob;
  },
};
