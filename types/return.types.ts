import type { Money } from './category.types';

/**
 * B8 Returns — customer side (/api/v1/me/returns*, /api/v1/public/returns/policy).
 * Field names follow the OpenAPI document of the SanskarVirasat API.
 */

export type ReturnReason = 'CHANGED_MIND' | 'DOES_NOT_FIT' | 'NOT_AS_DESCRIBED' | 'QUALITY' | 'OTHER';
export type ReturnRefundMethod = 'ORIGINAL' | 'STORE_CREDIT';
export type ReturnStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'SHIPPED_BACK'
  | 'RECEIVED'
  | 'REFUNDED'
  | 'REJECTED'
  | 'CANCELLED';

/** ReturnSettings: GET /api/v1/public/returns/policy, and ReturnEligibility.rules. enabled false = returns are off. */
export interface ReturnSettings {
  apparelReturnable?: boolean | null;
  customerPaysReturnShipping?: boolean | null;
  enabled?: boolean | null;
  foodReturnable?: boolean | null;
  instructions?: string | null;
  restockingFeePercent?: number | null;
  returnShippingFee?: Money | null;
  storeCreditAllowed?: boolean | null;
  windowDays?: number | null;
}

/**
 * One line of ReturnEligibility.items ("per item: returnable and how many units").
 * The published schema lists variantId and quantity. CreateReturnRequest needs the order
 * line's itemId, which is not part of the published OrderItem schema, so it is read from
 * here when the backend sends it (see the implementation report).
 */
export interface ReturnEligibilityItem {
  itemId?: string | null;
  variantId?: string | null;
  /** Units that can still be returned (published schema). */
  quantity?: number | null;
  /** Same meaning, under the name some backend builds use; read when present. */
  maxQuantity?: number | null;
  returnable?: boolean | null;
  reason?: string | null;
  productName?: string | null;
  variantName?: string | null;
}

/** GET /api/v1/me/returns/eligibility?orderId= */
export interface ReturnEligibility {
  deadline?: string | null;
  eligible?: boolean | null;
  items?: ReturnEligibilityItem[] | null;
  /** Why not, when eligible is false. */
  reason?: string | null;
  rules?: ReturnSettings | null;
}

export interface ReturnLineRequest {
  /** itemId from the order. */
  itemId: string;
  quantity: number;
}

/** POST /api/v1/me/returns */
export interface CreateReturnRequest {
  orderId: string;
  items: ReturnLineRequest[];
  reason: ReturnReason;
  comment?: string;
  /** ORIGINAL (PayPal, default) or STORE_CREDIT when allowed. */
  refundMethod?: ReturnRefundMethod;
}

/**
 * One line of a return. Swagger lists only variantId and quantity, but its "Item" schema is shared by
 * several responses and is known to leave fields out, so the rest are read when the API sends them.
 */
export interface ReturnItem {
  variantId?: string | null;
  quantity?: number | null;
  /** The order line, as in CreateReturnRequest. */
  itemId?: string | null;
  productId?: string | null;
  productName?: string | null;
  variantName?: string | null;
  sku?: string | null;
  imageUrl?: string | null;
}

export interface ReturnRequestRecord {
  approvedAt?: string | null;
  comment?: string | null;
  createdAt?: string | null;
  customerShippedAt?: string | null;
  expectedRefund?: Money | null;
  hasLabel?: boolean | null;
  items?: ReturnItem[] | null;
  itemsValue?: Money | null;
  orderId?: string | null;
  orderNumber?: string | null;
  reason?: ReturnReason | string | null;
  receivedAt?: string | null;
  refundMethod?: ReturnRefundMethod | string | null;
  refunded?: Money | null;
  refundedAt?: string | null;
  restockingFee?: Money | null;
  returnCarrier?: string | null;
  returnId: string;
  returnShippingFee?: Money | null;
  returnTracking?: string | null;
  staffNote?: string | null;
  status?: ReturnStatus | string | null;
}

export interface ReturnPage {
  content: ReturnRequestRecord[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** POST /api/v1/me/returns/{returnId}/shipped — both optional. */
export interface ReturnShippedRequest {
  carrier?: string;
  trackingNumber?: string;
}
