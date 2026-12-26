/** Backend enum Sale.status. */
export type SaleStatus = 'SCHEDULED' | 'RUNNING' | 'ENDED' | 'CANCELLED';

/** A product in a sale (schema SaleProduct). */
export interface SaleProduct {
  productId: string;
  name?: string | null;
  slug?: string | null;
}

/**
 * Schema Sale — the same shape on the admin and public endpoints. discountedVariants,
 * startedAt and endedAt are admin only (null on the storefront).
 */
export interface Sale {
  saleId: string;
  name: string;
  slug: string;
  description?: string | null;
  bannerUrl?: string | null;
  percentOff: number;
  status: SaleStatus | string;
  startsAt: string;
  endsAt: string;
  products?: SaleProduct[];
  discountedVariants?: number | null;
  startedAt?: string | null;
  endedAt?: string | null;
}

/** GET /admin/sales (schema PageResponseSale). */
export interface SalePage {
  content: Sale[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminSaleQuery {
  status?: SaleStatus | '';
  page?: number;
  /** 1-100, default 20. */
  size?: number;
}

/**
 * POST /admin/sales and PUT /admin/sales/{id} (schema SaleRequest). Required: name, percentOff (1-90),
 * startsAt, endsAt. Give productIds (max 500), categoryIds (max 20) or both; categories are expanded
 * to their active products when saved. slug is optional (made from the name when empty).
 */
export interface SaleRequest {
  name: string;
  slug?: string;
  description?: string;
  bannerUrl?: string;
  percentOff: number;
  startsAt: string;
  endsAt: string;
  productIds?: string[];
  categoryIds?: string[];
}

export type CreateSaleRequest = SaleRequest;
export type UpdateSaleRequest = SaleRequest;
