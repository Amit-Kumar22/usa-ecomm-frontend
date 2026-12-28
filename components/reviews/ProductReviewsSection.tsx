'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, BadgeCheck, ChevronLeft, ChevronRight, Info, LoaderCircle, MessageSquareText, PenLine, RefreshCw, ThumbsUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, errorStatus } from '../../lib/issues';
import { reviewService } from '../../services/review.service';
import type { ProductDetail } from '../../types/product.types';
import type { PublicReview, PublicReviewSort, ReviewEligibility, ReviewPage } from '../../types/review.types';
import ReviewPhotoGallery from './ReviewPhotoGallery';
import ReviewStars from './ReviewStars';
import RateLimitNotice from '../common/RateLimitNotice';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';

const PAGE_SIZE = 10;

const SORT_OPTIONS: { value: PublicReviewSort; label: string }[] = [
  { value: 'NEWEST', label: 'Newest' },
  { value: 'MOST_HELPFUL', label: 'Most Helpful' },
  { value: 'HIGHEST', label: 'Highest rated' },
  { value: 'LOWEST', label: 'Lowest rated' },
];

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

/** The problem detail the backend sent, if any. */
function problemDetail(cause: unknown): string {
  const data = (cause as { data?: unknown } | null)?.data;
  const detail = data && typeof data === 'object' ? (data as { detail?: unknown }).detail : undefined;
  return typeof detail === 'string' ? detail : '';
}

function helpfulErrorText(cause: unknown): string {
  const status = errorStatus(cause);
  const detail = problemDetail(cause);
  if (status === 422) return /own review/i.test(detail) || !detail ? 'You can’t mark your own review as helpful.' : detail;
  if (status === 404) return 'This review is no longer available.';
  if (status === 403) return 'Your account can’t vote on reviews right now.';
  if (status === 400) return detail || 'This vote couldn’t be saved.';
  if (status === undefined && cause instanceof TypeError) return 'Couldn’t reach the store. Check your connection and try again.';
  return detail || errorMessage(cause, 'Your vote could not be saved. Please try again.');
}

export default function ProductReviewsSection({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const { accessToken, loading: authLoading, requireAuth, authModalOpen } = useAuth();
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState('');
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [reviews, setReviews] = useState<ReviewPage<PublicReview> | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState('');
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<PublicReviewSort>('NEWEST');
  const [reloadKey, setReloadKey] = useState(0);
  /** Review ids I marked helpful (GET /me/helpful-reviews?product=slug); signed-in customers only. */
  const [helpfulIds, setHelpfulIds] = useState<Set<string>>(() => new Set());
  const [helpfulBusy, setHelpfulBusy] = useState<Record<string, boolean>>({});
  const helpfulBusyRef = useRef<Set<string>>(new Set());
  const [helpfulMessage, setHelpfulMessage] = useState<{ reviewId: string; text: string } | null>(null);
  /** Reviews the backend refused with 422 "Your own review" (besides eligibility.reviewId). */
  const [ownReviewIds, setOwnReviewIds] = useState<Set<string>>(() => new Set());
  /** Which review a 429 came from, so its countdown shows under that review. */
  const [limitedReviewId, setLimitedReviewId] = useState<string | null>(null);
  const helpfulLimit = useRateLimitCountdown(product.slug, {
    limitedMessage: (seconds) => `Too many votes in a short time. Please try again in ${seconds} seconds.`,
  });
  /** The current product, so answers that arrive after navigating away are ignored. */
  const slugRef = useRef(product.slug);
  slugRef.current = product.slug;
  /** A guest's click on Helpful, replayed once they have signed in and their votes are known. */
  const pendingVoteRef = useRef<string | null>(null);
  const [helpfulLoaded, setHelpfulLoaded] = useState(false);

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

  // Never carry one product's votes or busy state over to another product or session.
  useEffect(() => {
    setHelpfulIds(new Set());
    setHelpfulBusy({});
    helpfulBusyRef.current = new Set();
    setHelpfulMessage(null);
    setOwnReviewIds(new Set());
    setLimitedReviewId(null);
    setHelpfulLoaded(false);
    if (authLoading || !accessToken) return;
    const controller = new AbortController();
    reviewService.getHelpfulReviews(product.slug, accessToken, controller.signal)
      .then((ids) => {
        if (!controller.signal.aborted) setHelpfulIds(new Set(ids));
      })
      .catch(() => {
        // Buttons stay unpressed; a vote still works and corrects the state.
      })
      .finally(() => {
        if (!controller.signal.aborted) setHelpfulLoaded(true);
      });
    return () => controller.abort();
  }, [accessToken, authLoading, product.slug]);

  /** Reads the current page again: helpfulCount on the public review is the source of truth. */
  const syncReviews = useCallback(() => {
    const slug = product.slug;
    reviewService.getPublicReviews(slug, page, PAGE_SIZE, undefined, sort)
      .then((response) => {
        if (slugRef.current === slug) setReviews(response);
      })
      .catch(() => {
        // The adjusted count stays until the next load.
      });
  }, [page, product.slug, sort]);

  const toggleHelpful = (review: PublicReview) => {
    if (!accessToken) {
      // Sign in through the existing modal, then the vote is sent for this review.
      pendingVoteRef.current = review.reviewId;
      requireAuth(() => undefined);
      return;
    }
    const id = review.reviewId;
    if (helpfulBusyRef.current.has(id) || ownReviewIds.has(id) || helpfulLimit.active) return;
    const pressed = helpfulIds.has(id);
    const slug = product.slug;
    helpfulBusyRef.current.add(id);
    setHelpfulBusy((prev) => ({ ...prev, [id]: true }));
    setHelpfulMessage(null);
    const request = pressed
      ? reviewService.removeHelpfulReview(id, accessToken)
      : reviewService.markReviewHelpful(id, accessToken);
    request
      .then(() => {
        if (slugRef.current !== slug) return;
        helpfulLimit.reset();
        setLimitedReviewId(null);
        setHelpfulIds((prev) => {
          const next = new Set(prev);
          if (pressed) next.delete(id);
          else next.add(id);
          return next;
        });
        // Show the change at once, then read the backend's count.
        setReviews((prev) => (prev ? {
          ...prev,
          content: prev.content.map((item) => (item.reviewId === id
            ? { ...item, helpfulCount: Math.max(0, (item.helpfulCount ?? 0) + (pressed ? -1 : 1)) }
            : item)),
        } : prev));
        syncReviews();
      })
      .catch((cause: unknown) => {
        if (slugRef.current !== slug) return;
        const status = errorStatus(cause);
        if (status === 401) {
          requireAuth(() => undefined);
          return;
        }
        // The vote state stays exactly as it was; only a message is added.
        if (helpfulLimit.handleError(cause)) {
          setLimitedReviewId(id);
          return;
        }
        if (status === 422) setOwnReviewIds((prev) => new Set(prev).add(id));
        setHelpfulMessage({ reviewId: id, text: helpfulErrorText(cause) });
        if (status === 404) syncReviews();
      })
      .finally(() => {
        helpfulBusyRef.current.delete(id);
        setHelpfulBusy((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      });
  };

  // Guest clicked Helpful and then signed in: send that vote once their existing votes are
  // known (so an earlier vote is not toggled off). Closing the sign-in modal cancels it.
  useEffect(() => {
    const pending = pendingVoteRef.current;
    if (!pending || !accessToken || !helpfulLoaded || !reviews) return;
    pendingVoteRef.current = null;
    if (helpfulIds.has(pending)) return;
    const review = reviews.content.find((item) => item.reviewId === pending);
    if (review && eligibility?.reviewId !== review.reviewId) toggleHelpful(review);
    // toggleHelpful is recreated each render; this runs once per pending vote.
  }, [accessToken, helpfulLoaded, reviews, helpfulIds, eligibility?.reviewId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!authModalOpen && !accessToken) pendingVoteRef.current = null;
  }, [authModalOpen, accessToken]);

  useEffect(() => {
    const controller = new AbortController();
    setReviewsLoading(true);
    setReviewsError('');
    reviewService.getPublicReviews(product.slug, page, PAGE_SIZE, controller.signal, sort)
      .then((response) => {
        if (!controller.signal.aborted) setReviews(response);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setReviewsError(errorMessage(cause, 'Could not load product reviews.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setReviewsLoading(false);
      });
    return () => controller.abort();
  }, [page, product.slug, sort, reloadKey]);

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
    <section className="wrap prv" id="reviews" aria-labelledby="product-reviews-title">
      <aside className="prv-side">
        <p className="prv-eyebrow">Customer feedback</p>
        <h2 id="product-reviews-title">Reviews &amp; Ratings</h2>
        {rating && rating.average != null && rating.count > 0 && (
          <div className="prv-score">
            <b>{rating.average.toFixed(1)}</b>
            <div>
              <ReviewStars rating={Math.round(rating.average)} label={`${rating.average.toFixed(1)} out of 5 stars`} />
              <span>Based on {rating.count} review{rating.count === 1 ? '' : 's'}</span>
            </div>
          </div>
        )}
        {!authLoading && !accessToken ? (
          <button className="btn primary prv-write" type="button" onClick={signInForReview}><PenLine size={14} aria-hidden="true" /> Sign in to review</button>
        ) : eligibilityLoading ? (
          <p className="prv-note"><LoaderCircle size={14} aria-hidden="true" className="orders-spinning" /> <span>Checking review eligibility…</span></p>
        ) : eligibility?.eligible ? (
          <Link className="btn primary prv-write" href={reviewLink}><PenLine size={14} aria-hidden="true" /> Write a Review</Link>
        ) : eligibility ? (
          <p className="prv-note" role="status">
            <Info size={14} aria-hidden="true" />
            <span>
              {eligibilityReason(eligibility.reason)}
              {eligibility.reviewId && <> <Link href="/account/reviews">Manage your review</Link></>}
            </span>
          </p>
        ) : eligibilityError ? (
          <p className="prv-note is-error" role="alert"><AlertCircle size={14} aria-hidden="true" /> <span>{eligibilityError}</span></p>
        ) : null}
      </aside>

      <div className="prv-main">
        {(reviews?.totalElements ?? 0) > 1 && (
          <div className="prv-toolbar">
            <span>{reviews?.totalElements} reviews</span>
            <label htmlFor="review-sort">Sort by</label>
            <select
              id="review-sort"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as PublicReviewSort);
                setPage(0);
              }}
              disabled={reviewsLoading}
            >
              {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        )}

        {reviewsError ? (
          <div className="prv-state is-error" role="alert">
            <p>{reviewsError}</p>
            <button type="button" className="btn outline small" onClick={() => setReloadKey((value) => value + 1)}>
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        ) : reviewsLoading && !reviews ? (
          <div className="prv-state" aria-live="polite"><p>Loading approved reviews…</p></div>
        ) : reviews?.content.length ? (
          <>
            <div className="prv-list">
              {reviews.content.map((review) => (
                <article className="prv-card" key={review.reviewId}>
                  <div className="prv-author">
                    <span className="prv-avatar" aria-hidden="true">{review.authorName?.trim().charAt(0).toUpperCase() || '?'}</span>
                    <div>
                      <b>{review.authorName}</b>
                      {review.verifiedPurchase && <span className="prv-verified"><BadgeCheck size={13} aria-hidden="true" /> Verified purchase</span>}
                    </div>
                    <time dateTime={review.submittedAt}>{reviewDate(review.submittedAt)}</time>
                  </div>
                  <ReviewStars rating={review.rating} />
                  {review.title && <h3>{review.title}</h3>}
                  {review.body && <p className="prv-body">{review.body}</p>}
                  <ReviewPhotoGallery photos={review.photos ?? []} />
                  <div className="prv-foot">
                    {(eligibility?.reviewId && eligibility.reviewId === review.reviewId) || ownReviewIds.has(review.reviewId) ? (
                      <span className="prv-own">
                        <ThumbsUp size={13} aria-hidden="true" /> Helpful ({review.helpfulCount ?? 0}) · Your review
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`prv-helpful${helpfulIds.has(review.reviewId) ? ' is-pressed' : ''}`}
                        aria-pressed={helpfulIds.has(review.reviewId)}
                        onClick={() => toggleHelpful(review)}
                        disabled={Boolean(helpfulBusy[review.reviewId]) || helpfulLimit.active}
                        aria-busy={Boolean(helpfulBusy[review.reviewId])}
                        title={!accessToken ? 'Sign in to mark reviews as helpful' : helpfulIds.has(review.reviewId) ? 'Remove your helpful vote' : 'Mark this review as helpful'}
                      >
                        {helpfulBusy[review.reviewId]
                          ? <LoaderCircle size={13} aria-hidden="true" className="orders-spinning" />
                          : <ThumbsUp size={13} aria-hidden="true" fill={helpfulIds.has(review.reviewId) ? 'currentColor' : 'none'} />}
                        Helpful ({review.helpfulCount ?? 0})
                        {helpfulIds.has(review.reviewId) && <span className="sr-only"> (you marked this helpful)</span>}
                      </button>
                    )}
                    {helpfulMessage?.reviewId === review.reviewId && (
                      <span className="prv-vote-error" role="alert">{helpfulMessage.text}</span>
                    )}
                    {limitedReviewId === review.reviewId && <RateLimitNotice limit={helpfulLimit} />}
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="prv-pages">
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
          <div className="prv-state">
            <MessageSquareText size={24} strokeWidth={1.5} aria-hidden="true" />
            <p>{reviewsLoading ? 'Refreshing approved reviews…' : 'No approved reviews yet.'}</p>
          </div>
        )}
      </div>
    </section>
  );
}
