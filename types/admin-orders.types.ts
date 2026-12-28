import type { Money } from './category.types';
import type { PaginatedResponse } from './payment.types';
import type { AdminOrderStatusValue, OrderPaymentStatusValue, OrderReviewReasonValue } from './payment.types';
import type {
  Order,
  OrderItem,
  OrderParcel,
  OrderPayment,
  OrderPricingBreakdown,
  OrderShipment,
  OrderShipmentEvent,
  OrderShippingAddress,
} from './order.types';

export type AdminOrderStatus = AdminOrderStatusValue | string;
export type AdminOrderPaymentStatus = OrderPaymentStatusValue | string;
export type AdminOrderReviewReason = OrderReviewReasonValue | string;

export type AdminBadgeTone = 'green' | 'saffron' | 'red' | 'blue' | 'gray';

export type OrderSortField = 'createdAt' | 'updatedAt' | 'totalMinor' | 'orderNumber';

export type OrderSortDirection = 'ASC' | 'DESC';

/**
 * Normalized row returned by GET /api/v1/admin/orders.
 *
 * The backend summary schema exposes `shipToState` and `reviewReason` only; a few
 * legacy fields are kept optional so the UI stays resilient if extra columns are
 * ever added to the response.
 */
export interface AdminOrderSummary {
  publicId: string;
  orderNumber: string;
  customerId?: string | number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  status: AdminOrderStatus;
  paymentStatus?: AdminOrderPaymentStatus | null;
  total: Money;
  totalMinor: number;
  createdAt: string;
  shipToState?: string | null;
  destinationCountry?: string | null;
  reviewReason?: AdminOrderReviewReason | null;
  /** Fraud check score; null until the order is paid. */
  riskScore?: number | null;
  flagged?: boolean;
}

export type AdminOrderListResponse = PaginatedResponse<AdminOrderSummary>;

/** OrderRiskSignal (OpenAPI). */
export interface OrderRiskSignal {
  code?: string | null;
  description?: string | null;
  points?: number | null;
}

export interface OrderHistoryEntry {
  actor?: string | null;
  actorId?: string | null;
  at?: string | null;
  from?: AdminOrderStatus | null;
  note?: string | null;
  override?: boolean | null;
  to?: AdminOrderStatus | null;
}

export interface OrderNote {
  authorId?: string | null;
  createdAt?: string | null;
  note?: string | null;
  publicId?: string | null;
}

/**
 * Full order payload returned by GET /api/v1/admin/orders/{orderId} and by every
 * order mutation endpoint.
 */
export interface AdminOrder {
  order: Order;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  customerId?: string | number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  deliveredAt?: string | null;
  heldFrom?: AdminOrderStatus | null;
  history?: OrderHistoryEntry[] | null;
  notes?: OrderNote[] | null;
  paidAt?: string | null;
  reviewFlaggedAt?: string | null;
  reviewReason?: AdminOrderReviewReason | null;
  /** Fraud check score; null until the order is paid. 50 or more puts the order on hold. */
  riskScore?: number | null;
  /** Why the fraud check scored the order; empty when nothing was found. */
  riskSignals?: OrderRiskSignal[] | null;
  shipments?: OrderShipment[] | null;
  shippedAt?: string | null;
}

export interface OrderListQuery {
  status?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
  customer?: string;
  orderNumber?: string;
  country?: string;
  state?: string;
  flagged?: boolean;
  page?: number;
  size?: number;
  sort?: string[];
}

export interface OrderFilterValues {
  status: string;
  paymentStatus: string;
  from: string;
  to: string;
  customer: string;
  orderNumber: string;
  country: string;
  state: string;
  flagged: '' | 'true' | 'false';
}

/** Shared with the customer side: see types/order.types.ts. */
export type { PreorderHold, PreorderHoldStatus } from './order.types';

export interface CancelOrderRequest {
  reason: string;
}

export interface HoldOrderRequest {
  reason: string;
}

export interface ResumeOrderRequest {
  reason: string;
}

export interface OrderNoteRequest {
  note: string;
}

export interface StatusOverrideRequest {
  reason: string;
  status: string;
}

export type { Money };

export type {
  Order,
  OrderItem,
  OrderParcel,
  OrderPayment,
  OrderPricingBreakdown,
  OrderShipment,
  OrderShipmentEvent,
  OrderShippingAddress,
};
