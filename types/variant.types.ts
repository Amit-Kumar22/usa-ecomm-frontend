import type { Money } from './category.types';

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface AdminVariant {
  publicId: string;
  name: string;
  sku: string;
  barcode?: string | null;
  price: Money;
  compareAtPrice?: Money | null;
  costPrice?: Money | null;
  netWeightG: number;
  shippingWeightG: number;
  lengthMm?: number | null;
  widthMm?: number | null;
  heightMm?: number | null;
  maxQtyPerOrder?: number | null;
  sortOrder?: number | null;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VariantRequest {
  name: string;
  sku: string;
  barcode?: string;
  price: number;
  compareAtPrice?: number | null;
  costPrice?: number | null;
  netWeightG: number;
  shippingWeightG: number;
  lengthMm?: number | null;
  widthMm?: number | null;
  heightMm?: number | null;
  maxQtyPerOrder?: number | null;
  sortOrder?: number;
  active?: boolean;
}

export interface ProductVariant {
  publicId: string;
  name: string;
  sku: string;
  price: Money;
  compareAtPrice?: Money | null;
  netWeightG?: number;
  maxQtyPerOrder?: number;
  stockStatus: StockStatus;
}
