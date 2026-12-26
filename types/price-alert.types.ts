import type { Money } from './category.types';

/** Schemas from Swagger for /api/v1/me/price-alerts. The list returns ACTIVE and NOTIFIED. */
export type PriceAlertStatus = 'ACTIVE' | 'NOTIFIED' | 'CANCELLED';

export interface PriceAlert {
  alertId: string;
  variantId?: string;
  variantName?: string | null;
  productId?: string;
  productName?: string | null;
  productSlug?: string | null;
  imageUrl?: string | null;
  status?: PriceAlertStatus | string;
  createdAt?: string | null;
  notifiedAt?: string | null;
  currentPrice?: Money | null;
  /** Price when the alert was set. */
  referencePrice?: Money | null;
  /** Null means any drop. */
  targetPrice?: Money | null;
}

export interface PriceAlertPage {
  content: PriceAlert[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PriceAlertQuery {
  page?: number;
  /** 1-100, default 20. */
  size?: number;
}

/** POST /me/price-alerts (schema PriceAlertRequest): any drop when targetPrice is left out; else USD, min 0.01. */
export interface CreatePriceAlertRequest {
  variantId: string;
  targetPrice?: number;
}
