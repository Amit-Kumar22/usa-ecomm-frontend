export interface ReviewPhoto {
  photoId: string;
  url?: string | null;
}

export interface ReviewEligibility {
  eligible: boolean;
  productId: string;
  reason?: string | null;
  reviewId?: string | null;
}

export interface ReviewableProduct {
  imageUrl?: string | null;
  name: string;
  productId: string;
  slug: string;
}

export interface CustomerReview {
  reviewId: string;
  productId: string;
  productName: string;
  productSlug: string;
  rating: number;
  title: string;
  body: string;
  photos: ReviewPhoto[];
  status: string;
  rejectionReason?: string | null;
  submittedAt: string;
  moderatedAt?: string | null;
}

export interface PublicReview {
  reviewId: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  photos: ReviewPhoto[];
  submittedAt: string;
  verifiedPurchase: boolean;
  /** Customers who found this review helpful (PublicReview.helpfulCount). */
  helpfulCount?: number | null;
}

/** Sort values GET /public/catalog/products/{slug}/reviews accepts (default NEWEST). */
export type PublicReviewSort = 'NEWEST' | 'HIGHEST' | 'LOWEST' | 'MOST_HELPFUL';

export interface ReviewPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ReviewRequest {
  body: string;
  photoIds: string[];
  productId: string;
  rating: number;
  title: string;
}

export interface ProductRating {
  /** One decimal; null or absent when there are no approved reviews. */
  average?: number | null;
  count: number;
}

export interface AdminReview {
  authorName: string;
  body: string;
  deleted: boolean;
  moderatedAt?: string | null;
  moderatedBy?: string | null;
  orderId: string;
  orderNumber: string;
  photoIds: string[];
  productId: string;
  productName: string;
  productSlug: string;
  rating: number;
  rejectionReason?: string | null;
  reviewId: string;
  status: string;
  submittedAt: string;
  title: string;
  userId: string;
}

export interface AdminReviewQuery {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | '';
  productId?: string;
  rating?: number | '';
  page?: number;
  size?: number;
}

export interface RejectReviewRequest {
  reason: string;
}
