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

export type SalesTaxRuleStatusFilter = 'all' | 'enabled' | 'disabled';
