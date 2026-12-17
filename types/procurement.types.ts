import type { Money } from './category.types';
import type { PaginatedResponse } from './payment.types';
import type { ProductType } from './product.types';

/* ------------------------------------------------------------------ */
/* Purchase orders                                                     */
/* ------------------------------------------------------------------ */

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CANCELLED';

export type PurchaseOrderSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'poNumber'
  | 'expectedDate'
  | 'status';

export type SortDirection = 'ASC' | 'DESC';

export interface PurchaseOrderItem {
  publicId?: string;
  productName?: string | null;
  productType?: ProductType | null;
  sku?: string | null;
  variantId?: string | null;
  variantName?: string | null;
  qtyOrdered?: number | null;
  qtyReceived?: number | null;
  qtyRemaining?: number | null;
  unitCost?: Money | null;
  lineTotal?: Money | null;
}

export interface PurchaseOrderReceipt {
  publicId?: string;
  grnNumber?: string | null;
  receivedAt?: string | null;
}

export interface PurchaseOrder {
  publicId: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string | null;
  supplier?: Supplier | null;
  status: PurchaseOrderStatus | string;
  expectedDate?: string | null;
  warehouseCode?: string | null;
  notes?: string | null;
  total?: Money | null;
  totalItems?: number | null;
  orderedQuantity?: number | null;
  receivedQuantity?: number | null;
  remainingQuantity?: number | null;
  items?: PurchaseOrderItem[];
  receipts?: PurchaseOrderReceipt[];
  sentAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export type PurchaseOrderPage = PaginatedResponse<PurchaseOrder>;

export interface PurchaseOrderFilterValues {
  status: PurchaseOrderStatus | '';
  supplierId: string;
  q: string;
}

export interface PurchaseOrderListQuery {
  status?: PurchaseOrderStatus | '';
  supplierId?: string;
  q?: string;
  page?: number;
  size?: number;
  sort?: string[];
}

export interface PurchaseOrderItemRequest {
  variantId: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseOrderRequest {
  supplierId: string;
  items: PurchaseOrderItemRequest[];
  expectedDate?: string;
  notes?: string;
  warehouse?: string;
}

export interface PurchaseOrderCancelRequest {
  reason: string;
}

/* ------------------------------------------------------------------ */
/* Suppliers                                                           */
/* ------------------------------------------------------------------ */

export interface BankDetails {
  accountHolderName?: string | null;
  /** Masked except on the dedicated SUPER_ADMIN reveal endpoint. */
  accountNumber?: string | null;
  bankName?: string | null;
  branch?: string | null;
  ifsc?: string | null;
}

export interface BankDetailsRequest {
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  branch?: string;
  ifsc: string;
}

export interface Supplier {
  publicId: string;
  code?: string | null;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  active?: boolean;
  rating?: number | null;
  notes?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  postalCode?: string | null;
  gstin?: string | null;
  fssaiLicenseNo?: string | null;
  fssaiValidUntil?: string | null;
  fssaiExpiringSoon?: boolean;
  bankDetails?: BankDetails | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SupplierRequest {
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  active?: boolean;
  rating?: number;
  notes?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  district?: string;
  state?: string;
  postalCode?: string;
  gstin?: string;
  fssaiLicenseNo?: string;
  fssaiValidUntil?: string;
  bankDetails?: BankDetailsRequest;
}

export type SupplierPage = PaginatedResponse<Supplier>;

export interface SupplierFilterValues {
  q: string;
  active: '' | 'true' | 'false';
}

export interface SupplierListQuery {
  q?: string;
  active?: boolean | '';
  page?: number;
  size?: number;
  sort?: string;
}

export type SupplierSortField = 'name' | 'code' | 'createdAt' | 'rating';

/**
 * String-based form model. Numbers/dates are kept as strings while editing and
 * converted only when the request payload is built.
 */
export interface SupplierFormValues {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  active: boolean;
  rating: string;
  notes: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  gstin: string;
  fssaiLicenseNo: string;
  fssaiValidUntil: string;
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  branch: string;
  ifsc: string;
}

export type SupplierFormErrors = Partial<Record<keyof SupplierFormValues, string>>;
