import type { Money } from './category.types';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface InventoryStockItem {
  damaged: number;
  lowStockThreshold?: number;
  nextExpiry?: string | null;
  onHand: number;
  productName: string;
  reserved: number;
  sellable: number;
  sku: string;
  stockStatus: string;
  variantId: string;
  variantName?: string;
}

export interface InventoryBatch {
  batchNo: string;
  createdAt?: string | null;
  /** Days from today (warehouse time) to expiry; null when the goods do not expire. */
  daysToExpiry?: number | null;
  /** yyyy-MM-dd; null when the goods do not expire. */
  expiryDate?: string | null;
  manufacturingDate?: string | null;
  productName?: string;
  publicId: string;
  qcCheckedAt?: string | null;
  qcNotes?: string | null;
  qcStatus?: string;
  qtyAvailable?: number;
  qtyDamaged?: number;
  qtyFree?: number;
  qtyReceived?: number;
  qtyReserved?: number;
  /** QC passed, active and enough shelf life at delivery. */
  sellable?: boolean;
  sku?: string;
  status?: string;
  /** INR. */
  unitCost?: Money | null;
  variantId?: string;
  variantName?: string;
  warehouseCode?: string;
}

export interface InventoryMovement {
  actor?: string;
  availableAfter?: number;
  availableDelta?: number;
  batchId?: string;
  batchNo?: string;
  damagedDelta?: number;
  occurredAt?: string;
  publicId: string;
  quantity?: number;
  reason?: string;
  referenceId?: string;
  referenceType?: string;
  reservedAfter?: number;
  reservedDelta?: number;
  sku?: string;
  type?: string;
  warehouseCode?: string;
}

export interface InventoryAdjustment {
  batchId?: string;
  batchNo?: string;
  createdAt?: string;
  decidedAt?: string;
  decidedBy?: string;
  decisionNote?: string;
  publicId: string;
  quantityDelta?: number;
  reason?: string;
  requestedBy?: string;
  sku?: string;
  status?: string;
  value?: {
    amount?: string | number;
    amountMinor?: number;
    currency?: string;
  } | number | null;
}

export interface Warehouse {
  active?: boolean;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  code?: string;
  contactEmail?: string;
  contactName?: string;
  contactPhone?: string;
  countryCode?: string;
  name?: string;
  postalCode?: string;
  publicId: string;
  region?: string;
  timeZone?: string;
  type?: string;
}

export interface WarehouseRequest {
  active?: boolean;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  code?: string;
  contactEmail?: string;
  contactName?: string;
  contactPhone?: string;
  countryCode?: string;
  name?: string;
  postalCode?: string;
  region?: string;
  timeZone?: string;
  type?: string;
}

export interface ThresholdRequest {
  lowStockThreshold: number;
}

export interface AdjustmentDecisionRequest {
  note: string;
}
