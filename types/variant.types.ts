import type { Money } from './category.types';

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface AdminVariant {
  publicId: string;
  name: string;
  sku: string;
  barcode?: string | null;
  colour?: string | null;
  colourHex?: string | null;
  size?: string | null;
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
  /** Required for FOOD. For APPAREL the backend defaults it to the size and colour. */
  name?: string;
  sku: string;
  barcode?: string;
  /** APPAREL only. On update: omit to keep the current value, send "" to clear it. */
  colour?: string;
  /** APPAREL only. 6-digit hex (#RRGGBB). On update: omit to keep, send "" to clear. */
  colourHex?: string;
  /** APPAREL only, and required there. */
  size?: string;
  /** USD, decimal number (e.g. 12.99). */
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
  colour?: string | null;
  colourHex?: string | null;
  size?: string | null;
  price: Money;
  compareAtPrice?: Money | null;
  netWeightG?: number | null;
  maxQtyPerOrder?: number | null;
  stockStatus: StockStatus;
}
