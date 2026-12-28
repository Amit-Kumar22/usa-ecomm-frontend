import type { Money } from './category.types';

/** One product in every box. The API now sends the product fields too; they are optional because Swagger lists only the first two. */
export interface SubscriptionPlanItem {
  variantId: string;
  quantity: number;
  productName?: string | null;
  variantName?: string | null;
  productSlug?: string | null;
  imageUrl?: string | null;
  available?: boolean | null;
}

/** GET /public/subscription-plans and /public/subscription-plans/{slug} (Swagger SubscriptionPlan). */
export interface SubscriptionPlan {
  planId: string;
  slug: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  active: boolean;
  intervalDays: number;
  discountPercent?: number | null;
  /** Today's prices of the items. */
  itemsPrice?: Money | null;
  /** itemsPrice after the plan discount. */
  boxPrice?: Money | null;
  items?: SubscriptionPlanItem[] | null;
}

/** POST /me/subscriptions. */
export interface SubscribeRequest {
  planId: string;
  /** yyyy-MM-dd; omitted = today. */
  firstBoxOn?: string;
}

export type SubscriptionStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED';

/** One prepared box (Swagger Box). */
export interface SubscriptionBox {
  boxId: string;
  number?: number | null;
  dueOn?: string | null;
  /** Null when the plan has no discount. */
  couponCode?: string | null;
  couponValidUntil?: string | null;
  itemsAdded?: number | null;
  itemsMissing?: number | null;
  /** The order placed with this box's coupon. */
  orderNumber?: string | null;
}

/** GET /me/subscriptions (a plain array, newest first) and every subscription action. */
export interface Subscription {
  subscriptionId: string;
  planId: string;
  planName?: string | null;
  planSlug?: string | null;
  status: SubscriptionStatus | string;
  intervalDays?: number | null;
  nextBoxOn?: string | null;
  boxes?: number | null;
  createdAt?: string | null;
  cancelledAt?: string | null;
  /** Latest first, up to 6. */
  recentBoxes?: SubscriptionBox[] | null;
}

export type SubscriptionAction = 'pause' | 'resume' | 'skip' | 'cancel';
