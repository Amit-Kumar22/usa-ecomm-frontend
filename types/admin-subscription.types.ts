import type { Subscription, SubscriptionPlan, SubscriptionStatus } from './subscription.types';

/** GET and PUT /admin/subscriptions/settings. The PUT needs every field. */
export interface AdminSubscriptionSettings {
  /** Customers can subscribe, and boxes are prepared. */
  enabled: boolean;
  maxActivePerCustomer: number;
  /** Days a box's coupon works. */
  payWithinDays: number;
}

/** POST /admin/subscriptions/plans and PUT /admin/subscriptions/plans/{planId}: every field is sent. */
export interface SubscriptionPlanRequest {
  name: string;
  description: string;
  imageUrl: string;
  intervalDays: number;
  discountPercent: number;
  active: boolean;
  items: { variantId: string; quantity: number }[];
}

export type AdminSubscriptionPlan = SubscriptionPlan;

/** One row of GET /admin/subscriptions. The API names the customer only by id. */
export interface AdminSubscription extends Subscription {
  customerId?: string | null;
}

export interface AdminSubscriptionQuery {
  status?: SubscriptionStatus | '';
  page?: number;
  size?: number;
}

export interface AdminSubscriptionPage {
  content: AdminSubscription[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminSubscriptionCounts {
  active: number;
  paused: number;
  cancelled: number;
}

/** POST /admin/subscriptions/run. */
export interface SubscriptionRunResult {
  boxesPrepared?: number;
}
