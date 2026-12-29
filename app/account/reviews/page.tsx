'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  PackageCheck,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import ReviewForm from '../../../components/reviews/ReviewForm';
import ReviewPhotoGallery from '../../../components/reviews/ReviewPhotoGallery';
import ReviewStars from '../../../components/reviews/ReviewStars';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage, errorStatus } from '../../../lib/issues';
import { publicProductService } from '../../../services/public/public-product.service';
import { reviewService } from '../../../services/review.service';
import type { ProductSummary } from '../../../types/product.types';
import type { CustomerReview, ReviewEligibility, ReviewPage, ReviewableProduct } from '../../../types/review.types';

const PAGE_SIZE = 10;

interface ReviewProductImage {
  name: string;
  imageUrl?: string | null;
  slug?: string;
}

const REVIEW_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Not published',
};
const REVIEW_STATUS_HINT: Record<string, string> = {
  PENDING: 'Not public yet: it is checked before it appears on the product page.',
  APPROVED: 'Shown on the product page.',
  REJECTED: 'Not shown on the product page.',
};

function statusTone(status: string): string {
  switch (status) {
    case 'PENDING': return 'pending';
    case 'APPROVED': return 'approved';
    case 'REJECTED': return 'rejected';
    default: return 'other';
  }
}

function formatReviewDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function readableEligibilityReason(reason?: string | null): string {
  if (reason === 'NOT_DELIVERED') return 'A delivered purchase is required before you can review this product.';
  if (reason === 'ALREADY_REVIEWED') return 'A review already exists for this product.';
  return reason || 'You are not eligible to review this product.';
}

function productMap(products: ProductSummary[]): Record<string, ReviewProductImage> {
  return products.reduce<Record<string, ReviewProductImage>>((result, product) => {
    result[product.publicId] = {
      name: product.name,
      imageUrl: product.imageUrl,
      slug: product.slug,
    };
    result[product.slug] = {
      name: product.name,
      imageUrl: product.imageUrl,
      slug: product.slug,
    };
    return result;
  }, {});
}

function ReviewProductCard({
  product,
  onWrite,
  disabled,
}: {
  product: ReviewableProduct;
  onWrite: (product: ReviewableProduct) => void;
  disabled: boolean;
}) {
  return (
    <article className="reviewable-product-card">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt="" />
      ) : (
        <span className="review-product-placeholder"><PackageCheck size={18} /></span>
      )}
      <div className="reviewable-product-copy">
        <strong>{product.name}</strong>
        <span>Delivered order</span>
      </div>
      <button className="btn primary small" type="button" onClick={() => onWrite(product)} disabled={disabled}>
        Write a Review
      </button>
    </article>
  );
}

function ReviewCard({
  review,
  image,
  onEdit,
  onDelete,
}: {
  review: CustomerReview;
  image?: ReviewProductImage;
  onEdit: (review: CustomerReview) => void;
  onDelete: (review: CustomerReview) => void;
}) {
  return (
    <article className="customer-review-card">
      <div className="customer-review-product">
        {image?.imageUrl ? (
          <img src={image.imageUrl} alt="" />
        ) : (
          <span className="review-product-placeholder"><PackageCheck size={18} /></span>
        )}
        <div>
          <Link href={review.productSlug ? `/products/${encodeURIComponent(review.productSlug)}` : '/shop'}>
            {review.productName}
          </Link>
          <span>
            Submitted {formatReviewDate(review.submittedAt)}
            {review.moderatedAt && review.status !== 'PENDING' ? ` · ${review.status === 'APPROVED' ? 'Approved' : 'Reviewed'} ${formatReviewDate(review.moderatedAt)}` : ''}
          </span>
        </div>
        <span className={`review-status-badge is-${statusTone(review.status)}`} title={REVIEW_STATUS_HINT[review.status] || undefined}>
          {REVIEW_STATUS_LABEL[review.status] || review.status}
        </span>
      </div>

      <div className="customer-review-content">
        <ReviewStars rating={review.rating} />
        <h3>{review.title}</h3>
        <p>{review.body}</p>
        {review.status === 'PENDING' && (
          <p className="review-pending-note">Waiting for moderation. It appears on the product page once approved.</p>
        )}
        {review.status === 'REJECTED' && review.rejectionReason && (
          <div className="review-rejection-note">
            <AlertCircle size={14} />
            <span>{review.rejectionReason}</span>
          </div>
        )}
        <ReviewPhotoGallery photos={review.photos ?? []} privatePhotos />
      </div>

      <div className="customer-review-actions">
        <button className="btn outline small" type="button" onClick={() => onEdit(review)}>Edit</button>
        <button className="btn outline small is-danger" type="button" onClick={() => onDelete(review)}>
          <Trash2 size={13} /> Delete
        </button>
      </div>
    </article>
  );
}

export default function MyReviewsPage() {
  const router = useRouter();
  const { accessToken, loading: authLoading, logout } = useAuth();
  const [reviewableProducts, setReviewableProducts] = useState<ReviewableProduct[]>([]);
  const [reviewableLoading, setReviewableLoading] = useState(true);
  const [reviewableError, setReviewableError] = useState('');
  const [reviewPage, setReviewPage] = useState<ReviewPage<CustomerReview> | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState('');
  const [page, setPage] = useState(0);
  const [productImages, setProductImages] = useState<Record<string, ReviewProductImage>>({});
  const [productImagesError, setProductImagesError] = useState('');
  const [productImagesLoaded, setProductImagesLoaded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ReviewableProduct | null>(null);
  const [editingReview, setEditingReview] = useState<CustomerReview | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomerReview | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pageBusy, setPageBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [queryProductId, setQueryProductId] = useState('');
  const [queryProductName, setQueryProductName] = useState('');
  const [queryProductSlug, setQueryProductSlug] = useState('');
  const [queryEligibilityLoading, setQueryEligibilityLoading] = useState(false);
  const queryHandled = useRef('');
  const imageLookupAttempted = useRef(new Set<string>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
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
    const params = new URLSearchParams(window.location.search);
    setQueryProductId(params.get('productId') || '');
    setQueryProductName(params.get('productName') || '');
    setQueryProductSlug(params.get('productSlug') || '');
  }, []);

  const loadReviewableProducts = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setReviewableProducts([]);
      setReviewableLoading(false);
      setReviewableError('Please sign in again to view reviewable products.');
      return;
    }
    setReviewableLoading(true);
    setReviewableError('');
    try {
      const products = await reviewService.getReviewableProducts(accessToken, signal);
      if (!signal?.aborted) setReviewableProducts(products);
    } catch (cause: unknown) {
      if (!signal?.aborted) {
        if (errorStatus(cause) === 401) logout();
        setReviewableError(errorMessage(cause, 'Could not load products waiting for a review.'));
      }
    } finally {
      if (!signal?.aborted) setReviewableLoading(false);
    }
  }, [accessToken, logout]);

  const loadReviews = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setReviewPage(null);
      setReviewsLoading(false);
      setReviewsError('Please sign in again to view your reviews.');
      return;
    }
    setReviewsLoading(true);
    setReviewsError('');
    try {
      const response = await reviewService.getMyReviews(page, PAGE_SIZE, accessToken, signal);
      if (!signal?.aborted) {
        setReviewPage(response);
        if (response.page !== page) setPage(response.page);
      }
    } catch (cause: unknown) {
      if (!signal?.aborted) {
        if (errorStatus(cause) === 401) logout();
        setReviewsError(errorMessage(cause, 'Could not load your reviews.'));
      }
    } finally {
      if (!signal?.aborted) setReviewsLoading(false);
    }
  }, [accessToken, logout, page]);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    void loadReviewableProducts(controller.signal);
    return () => controller.abort();
  }, [authLoading, loadReviewableProducts]);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    void loadReviews(controller.signal);
    return () => controller.abort();
  }, [authLoading, loadReviews]);

  useEffect(() => {
    let active = true;
    publicProductService.list({ page: 0, size: 100 })
      .then((response) => {
        if (active) {
          setProductImages(productMap(response.content ?? []));
          setProductImagesError('');
          setProductImagesLoaded(true);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setProductImages({});
          setProductImagesError(errorMessage(cause, 'Product images could not be loaded.'));
          setProductImagesLoaded(true);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!productImagesLoaded || !reviewPage?.content.length) return;
    const missing = reviewPage.content.filter((review) => (
      review.productSlug
      && !productImages[review.productId]
      && !productImages[review.productSlug]
      && !imageLookupAttempted.current.has(review.productSlug)
    ));
    if (!missing.length) return;
    missing.forEach((review) => imageLookupAttempted.current.add(review.productSlug));
    let active = true;
    Promise.all(missing.map(async (review) => {
      try {
        const detail = await publicProductService.getBySlug(review.productSlug);
        const imageUrl = detail.images?.find((image) => image.url)?.url || null;
        return {
          review,
          product: {
            name: detail.name,
            slug: detail.slug,
            imageUrl,
          },
          error: '',
        };
      } catch (cause: unknown) {
        return {
          review,
          product: {
            name: review.productName,
            slug: review.productSlug,
            imageUrl: null,
          },
          error: errorMessage(cause, `Image unavailable for ${review.productName}.`),
        };
      }
    })).then((results) => {
      if (!active) return;
      setProductImages((current) => {
        const next = { ...current };
        results.forEach(({ review, product }) => {
          next[review.productId] = product;
          next[review.productSlug] = product;
        });
        return next;
      });
      const failures = results.filter((result) => result.error).map((result) => result.error);
      setProductImagesError(failures.join(' '));
    });
    return () => { active = false; };
  }, [productImages, productImagesLoaded, reviewPage?.content]);

  useEffect(() => {
    if (!queryProductId || !accessToken || !productImagesLoaded || reviewableLoading || queryHandled.current === queryProductId) return;
    queryHandled.current = queryProductId;
    let active = true;
    setQueryEligibilityLoading(true);
    const controller = new AbortController();
    reviewService.getEligibility(queryProductId, accessToken, controller.signal)
      .then((eligibility: ReviewEligibility) => {
        if (!active || controller.signal.aborted) return;
        if (!eligibility.eligible) {
          showToast('info', readableEligibilityReason(eligibility.reason));
          return;
        }
        const fromList = reviewableProducts.find((product) => product.productId === queryProductId);
        const catalogProduct = productImages[queryProductId];
        setEditingReview(null);
        setSelectedProduct(fromList ?? {
          productId: queryProductId,
          name: queryProductName || catalogProduct?.name || 'Product',
          slug: queryProductSlug || catalogProduct?.slug || '',
          imageUrl: catalogProduct?.imageUrl || null,
        });
      })
      .catch((cause: unknown) => {
        if (active && !controller.signal.aborted) showToast('error', errorMessage(cause, 'Could not check review eligibility.'));
      })
      .finally(() => {
        if (active) setQueryEligibilityLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, productImages, productImagesLoaded, queryProductId, queryProductName, queryProductSlug, reviewableLoading, reviewableProducts, showToast]);

  const closeForm = useCallback(() => {
    setSelectedProduct(null);
    setEditingReview(null);
    // The product in the link is dealt with. Left set, the next list refresh would check its
    // eligibility again and report the review just submitted as "already exists".
    setQueryProductId('');
    router.replace('/account/reviews', { scroll: false });
  }, [router]);

  const openReviewForm = async (product: ReviewableProduct) => {
    if (!accessToken || pageBusy) return;
    setPageBusy(true);
    try {
      const eligibility = await reviewService.getEligibility(product.productId, accessToken);
      if (!eligibility.eligible) {
        showToast('info', readableEligibilityReason(eligibility.reason));
        await loadReviewableProducts();
        return;
      }
      setEditingReview(null);
      setSelectedProduct(product);
    } catch (cause: unknown) {
      showToast('error', errorMessage(cause, 'Could not check review eligibility.'));
    } finally {
      setPageBusy(false);
    }
  };

  const onFormSuccess = async (updated: boolean) => {
    closeForm();
    showToast('success', updated
      ? 'Your review was updated and is pending approval again. It will be hidden publicly until approved.'
      : 'Your review was submitted and is waiting for approval.');
    // A new review is listed first; changing the page loads it.
    const showFirstPage = !updated && page > 0;
    if (showFirstPage) setPage(0);
    await Promise.all([showFirstPage ? undefined : loadReviews(), loadReviewableProducts()]);
  };

  const handleDelete = async () => {
    if (!pendingDelete || !accessToken || deleting) return;
    setDeleting(true);
    try {
      await reviewService.deleteReview(pendingDelete.reviewId, accessToken);
      showToast('success', 'Your review and its photos were deleted.');
      setPendingDelete(null);
      const lastItemOnPage = (reviewPage?.content.length ?? 0) <= 1 && page > 0;
      if (lastItemOnPage) setPage((value) => Math.max(0, value - 1));
      else await loadReviews();
      await loadReviewableProducts();
    } catch (cause: unknown) {
      showToast('error', errorMessage(cause, 'Could not delete this review.'));
    } finally {
      setDeleting(false);
    }
  };

  const reviews = reviewPage?.content ?? [];
  const totalPages = reviewPage?.totalPages ?? 0;
  const currentProduct = useMemo(() => {
    if (editingReview) {
      const image = productImages[editingReview.productId] || productImages[editingReview.productSlug];
      return {
        productId: editingReview.productId,
        name: editingReview.productName,
        slug: editingReview.productSlug,
        imageUrl: image?.imageUrl || null,
      };
    }
    return selectedProduct;
  }, [editingReview, productImages, selectedProduct]);

  return (
    <section className="account-card reviews-page">
      <header className="reviews-page-heading">
        <div>
          <p className="orders-eyebrow">Your account</p>
          <h1>My Reviews</h1>
          <p className="muted">Share your experience and manage your product reviews.</p>
        </div>
        <button className="btn outline small" type="button" onClick={() => {
          void loadReviewableProducts();
          void loadReviews();
        }} disabled={reviewableLoading || reviewsLoading}>
          <RefreshCw size={14} className={reviewableLoading || reviewsLoading ? 'orders-spinning' : ''} /> Refresh
        </button>
      </header>

      {toast && (
        <div className={`review-toast is-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{toast.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}
      {productImagesError && <p className="review-image-error" role="status">{productImagesError}</p>}

      {queryEligibilityLoading && (
        <div className="review-inline-state" aria-live="polite">
          <LoaderCircle size={15} className="orders-spinning" /> Checking review eligibility…
        </div>
      )}

      {currentProduct && (
        <section className="review-editor-card" aria-label={editingReview ? 'Edit review' : 'Write a review'}>
          <ReviewForm
            productId={currentProduct.productId}
            productName={currentProduct.name}
            productImage={currentProduct.imageUrl}
            review={editingReview}
            onCancel={editingReview ? closeForm : undefined}
            onSuccess={(updated) => void onFormSuccess(updated)}
          />
        </section>
      )}

      <section className="reviewable-products-section">
        <header className="review-section-heading">
          <div>
            <h2>Products Waiting for Your Review</h2>
            <p>{reviewableProducts.length} product{reviewableProducts.length === 1 ? '' : 's'} available</p>
          </div>
          <PackageCheck size={18} />
        </header>
        {reviewableError ? (
          <div className="review-section-error" role="alert">
            <span>{reviewableError}</span>
            <button type="button" className="btn outline small" onClick={() => void loadReviewableProducts()}>Try again</button>
          </div>
        ) : reviewableLoading ? (
          <div className="review-section-state" aria-live="polite">Loading reviewable products…</div>
        ) : reviewableProducts.length === 0 ? (
          <div className="review-section-empty">No delivered products are waiting for a review.</div>
        ) : (
          <div className="reviewable-product-list">
            {reviewableProducts.map((product) => (
              <ReviewProductCard
                key={product.productId}
                product={product}
                onWrite={(item) => void openReviewForm(item)}
                disabled={pageBusy || queryEligibilityLoading}
              />
            ))}
          </div>
        )}
      </section>

      <section className="my-submitted-reviews-section">
        <header className="review-section-heading">
          <div>
            <h2>My Submitted Reviews</h2>
            <p>{reviewPage?.totalElements ?? 0} review{reviewPage?.totalElements === 1 ? '' : 's'}</p>
          </div>
          <Star size={18} />
        </header>

        {reviewsError ? (
          <div className="review-section-error" role="alert">
            <span>{reviewsError}</span>
            <button type="button" className="btn outline small" onClick={() => void loadReviews()}>Try again</button>
          </div>
        ) : reviewsLoading && !reviewPage ? (
          <div className="review-section-state" aria-live="polite">
            <LoaderCircle size={15} className="orders-spinning" /> Loading your reviews…
          </div>
        ) : reviews.length === 0 ? (
          <div className="review-section-empty">You haven’t submitted any product reviews yet.</div>
        ) : (
          <>
            <div className={`customer-review-list${reviewsLoading ? ' is-refreshing' : ''}`}>
              {reviews.map((review) => (
                <ReviewCard
                  key={review.reviewId}
                  review={review}
                  image={productImages[review.productId] || productImages[review.productSlug]}
                  onEdit={(item) => {
                    setSelectedProduct(null);
                    setEditingReview(item);
                  }}
                  onDelete={setPendingDelete}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <div className="review-pagination">
                <button className="btn outline small" type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page <= 0 || reviewsLoading}>
                  <ChevronLeft size={14} /> Previous
                </button>
                <span>Page {page + 1} of {totalPages}</span>
                <button className="btn outline small" type="button" onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))} disabled={page + 1 >= totalPages || reviewsLoading}>
                  Next <ChevronRight size={14} />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {pendingDelete && (
        <div className="review-modal-backdrop" role="presentation" onClick={() => !deleting && setPendingDelete(null)}>
          <section
            className="review-delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <span><Trash2 size={18} /></span>
              <button type="button" aria-label="Close dialog" onClick={() => setPendingDelete(null)} disabled={deleting}><X size={16} /></button>
            </header>
            <h2 id="review-delete-title">Delete this review?</h2>
            <p>Deleting your review also deletes its uploaded photos. This action can’t be undone.</p>
            <div className="review-delete-actions">
              <button className="btn outline" type="button" onClick={() => setPendingDelete(null)} disabled={deleting}>Keep review</button>
              <button className="btn primary is-danger" type="button" onClick={() => void handleDelete()} disabled={deleting}>
                {deleting ? <><LoaderCircle size={14} className="orders-spinning" /> Deleting…</> : 'Delete review'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
