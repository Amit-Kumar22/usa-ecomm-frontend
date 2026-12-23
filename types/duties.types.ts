import type { Money } from './category.types';

export interface CustomsFeeResponse {
  configured: boolean;
  fee?: Money | null;
}

export interface CustomsFeeRequest {
  fee: number;
}

export interface CustomsFeeConfig {
  configured: boolean;
  fee: Money | null;
  enabled?: boolean;
  ratePercent?: number;
  dutiesTaxable?: boolean;
  shippingTaxable?: boolean;
  stateCode?: string;
  updatedAt?: string | null;
}

export interface SalesTaxRule {
  stateCode: string;
  ratePercent: number;
  dutiesTaxable: boolean;
  shippingTaxable: boolean;
  enabled: boolean;
  updatedAt?: string | null;
}

export interface SalesTaxRuleRequest {
  dutiesTaxable: boolean;
  enabled: boolean;
  ratePercent: number;
  shippingTaxable: boolean;
}

/** GET/POST/PUT /api/v1/admin/duties/rates — import duty by HS code (OpenAPI schema DutyRate). */
export interface DutyRate {
  publicId: string;
  /** As stored, e.g. "190590" or "1905.90". */
  hsCode: string;
  /** Total duty for goods from India, including additional tariffs. */
  ratePercent: number;
  description?: string | null;
  updatedAt?: string | null;
}

/** OpenAPI schema DutyRateRequest. */
export interface DutyRateRequest {
  /** 4, 6, 8 or 10 digits; dots optional. The longest match is used. */
  hsCode: string;
  /** 0–500. */
  ratePercent: number;
  /** Up to 255 characters. */
  description?: string;
}

export type SalesTaxRuleStatusFilter = 'all' | 'enabled' | 'disabled';
