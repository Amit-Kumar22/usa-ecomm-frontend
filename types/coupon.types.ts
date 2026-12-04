import type { Money } from './category.types';

export type CouponType = 'PERCENTAGE' | 'FLAT';

export interface AdminCoupon {
  publicId: string;
  code: string;
  description?: string | null;
  type: CouponType;
  percentOff?: number | null;
  amountOff?: Money | null;
  maxDiscount?: Money | null;
  minOrderValue?: Money | null;
  firstOrderOnly?: boolean;
  usageLimitTotal?: number | null;
  usageLimitPerUser?: number | null;
  timesUsed?: number;
  productIds?: string[];
  categoryIds?: string[];
  active: boolean;
  validFrom?: string | null;
  validTo?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponRequest {
  active?: boolean;
  amountOff?: number | null;
  categoryIds?: string[];
  code: string;
  description?: string | null;
  firstOrderOnly?: boolean;
  maxDiscount?: number | null;
  minOrderValue?: number | null;
  percentOff?: number | null;
  productIds?: string[];
  type: CouponType;
  usageLimitPerUser?: number | null;
  usageLimitTotal?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
}
