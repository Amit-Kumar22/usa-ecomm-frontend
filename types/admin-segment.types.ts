import type { Money } from './category.types';

/** Every rule is optional; a customer must match all the given ones. Only paid orders count. */
export interface SegmentRules {
  minOrders?: number | null;
  maxOrders?: number | null;
  /** USD. */
  minSpend?: number | null;
  maxSpend?: number | null;
  orderedWithinDays?: number | null;
  notOrderedForDays?: number | null;
  joinedWithinDays?: number | null;
  /** Shipped to any of these states. */
  states?: string[];
  /** true: only customers who agreed to marketing email; empty: anyone. */
  marketingOptIn?: boolean | null;
}

/** SegmentRequest (OpenAPI): preview, create and update. */
export interface SegmentPayload extends SegmentRules {
  name: string;
  description?: string | null;
}

/** Segment (OpenAPI). Spend comes back as Money, not as the number that was sent. */
export interface Segment extends Omit<SegmentRules, 'minSpend' | 'maxSpend' | 'states'> {
  segmentId: string;
  name: string;
  description?: string | null;
  minSpend?: Money | null;
  maxSpend?: Money | null;
  states?: string[] | null;
  /** Customers in it now. */
  customerCount?: number | null;
  /** Coupons only these customers can use. */
  couponCodes?: string[] | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** SegmentCustomer (OpenAPI). It has no phone or state. */
export interface SegmentCustomer {
  userId: string;
  fullName?: string | null;
  email?: string | null;
  paidOrders?: number | null;
  spent?: Money | null;
  lastOrderAt?: string | null;
  joinedAt?: string | null;
  marketingOptIn?: boolean | null;
}

export interface SegmentPreviewResponse {
  customerCount: number;
  /** Up to 20. */
  sample: SegmentCustomer[];
}

export interface SegmentCustomerPage {
  content: SegmentCustomer[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Replaces the segment's whole list. */
export interface SegmentCouponsRequest {
  couponCodes: string[];
}
