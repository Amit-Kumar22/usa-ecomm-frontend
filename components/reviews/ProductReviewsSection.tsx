'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, errorStatus } from '../../lib/issues';
import { reviewService } from '../../services/review.service';
import type { ProductDetail } from '../../types/product.types';
import type { PublicReview, ReviewEligibility, ReviewPage } from '../../types/review.types';
import ReviewPhotoGallery from './ReviewPhotoGallery';
import ReviewStars from './ReviewStars';

const PAGE_SIZE = 10;

function reviewDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function eligibilityReason(reason?: string | null): string {
  if (reason === 'NOT_DELIVERED') return 'A delivered purchase is required before you can review this product.';
  if (reason === 'ALREADY_REVIEWED') return 'You have already reviewed this product. You can manage it in My Reviews.';
  return reason || 'You are not eligible to review this product.';
}

export default function ProductReviewsSection({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const { accessToken, loading: authLoading, requireAuth } = useAuth();
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState('');
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [reviews, setReviews] = useState<ReviewPage<PublicReview> | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState('');
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    if (!accessToken) {
      setEligibility(null);
      setEligibilityError('');
      setEligibilityLoading(false);
      return;
    }

    const controller = new AbortController();
    setEligibilityLoading(true);
    setEligibilityError('');
    reviewService.getEligibility(product.publicId, accessToken, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setEligibility(response);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (errorStatus(cause) === 401) {
          setEligibilityError('Sign in again to check whether you can review this product.');
        } else {
          setEligibilityError(errorMessage(cause, 'Could not check review eligibility.'));
        }
      })
      .finally(() => setEligibilityLoading(false));
    return () => controller.abort();
  }, [accessToken, authLoading, product.publicId, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    setReviewsLoading(true);
    setReviewsError('');
    reviewService.getPublicReviews(product.slug, page, PAGE_SIZE, controller.signal)
      .then((response) => setReviews(response))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setReviewsError(errorMessage(cause, 'Could not load product reviews.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setReviewsLoading(false);
      });
    return () => controller.abort();
  }, [page, product.slug, reloadKey]);

  const reviewParams = new URLSearchParams({
    productId: product.publicId,
    productName: product.name,
    productSlug: product.slug,
  });
  const reviewLink = `/account/reviews?${reviewParams.toString()}`;
  const signInForReview = () => requireAuth(() => router.push(reviewLink));
  const rating = product.rating;
  const totalPages = reviews?.totalPages ?? 0;

  return (
    <section className="wrap product-reviews-section" id="reviews" aria-labelledby="product-reviews-title">
      <div className="product-reviews-heading">
        <div>
          <p className="eyebrow">CUSTOMER FEEDBACK</p>
          <h2 id="product-reviews-title">Reviews &amp; Ratings</h2>
        </div>
        {rating && rating.average !== null && rating.count > 0 && (
          <div className="product-review-summary">
            <span className="product-review-average"><Star size={16} fill="currentColor" /> {rating.average.toFixed(1)}</span>
            <span>{rating.count} review{rating.count === 1 ? '' : 's'}</span>
          </div>
        )}
      </div>

      <div className="product-review-action">
        {!authLoading && !accessToken ? (
          <button className="btn primary" type="button" onClick={signInForReview}>Sign in to review</button>
        ) : eligibilityLoading ? (
          <span className="review-inline-state">Checking review eligibility…</span>
        ) : eligibility?.eligible ? (
          <Link className="btn primary" href={reviewLink}>Write a Review</Link>
        ) : eligibility ? (
          <p className="review-eligibility-note" role="status">
            {eligibilityReason(eligibility.reason)}
            {eligibility.reviewId && <Link href="/account/reviews">Manage your review</Link>}
          </p>
        ) : eligibilityError ? (
          <p className="review-eligibility-note is-error" role="alert">
            <AlertCircle size={14} /> {eligibilityError}
          </p>
        ) : null}
      </div>

      {reviewsError ? (
        <div className="product-review-message is-error" role="alert">
          <span>{reviewsError}</span>
          <button type="button" className="btn outline small" onClick={() => setReloadKey((value) => value + 1)}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : reviewsLoading && !reviews ? (
        <div className="product-review-message" aria-live="polite">Loading approved reviews…</div>
      ) : reviews?.content.length ? (
        <>
          <div className="product-review-list">
            {reviews.content.map((review) => (
              <article className="product-review-card" key={review.reviewId}>
                <header>
                  <div>
                    <ReviewStars rating={review.rating} />
                    <h3>{review.title}</h3>
                    <p>{review.authorName} · {reviewDate(review.submittedAt)}{review.verifiedPurchase ? ' · Verified purchase' : ''}</p>
                  </div>
                </header>
                <p className="product-review-body">{review.body}</p>
                <ReviewPhotoGallery photos={review.photos ?? []} />
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="review-pagination">
              <button type="button" className="btn outline small" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page <= 0 || reviewsLoading}>
                <ChevronLeft size={14} /> Previous
              </button>
              <span>Page {page + 1} of {totalPages}</span>
              <button type="button" className="btn outline small" onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))} disabled={page + 1 >= totalPages || reviewsLoading}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="product-reviews-empty">
          <p>{reviewsLoading ? 'Refreshing approved reviews…' : 'No approved reviews yet.'}</p>
        </div>
      )}
    </section>
  );
}
