import type { StockStatus } from './variant.types';

/** ACTIVE until the backend notifies the customer, then NOTIFIED. */
export type StockAlertStatus = 'ACTIVE' | 'NOTIFIED' | 'CANCELLED';

export interface StockAlert {
  alertId: string;
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl?: string | null;
  variantId: string;
  variantName: string;
  sku?: string | null;
  status: StockAlertStatus;
  /** Current availability of the variant. */
  stockStatus: StockStatus;
  createdAt: string;
  notifiedAt?: string | null;
}

export interface StockAlertPage {
  content: StockAlert[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface StockAlertRequest {
  variantId: string;
}
