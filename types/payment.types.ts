import type { Money } from './category.types';

export interface PayPalCreateResponse {
  paypalOrderId: string;
  approveUrl: string;
  status: string;
}

export interface PaymentAttempt {
  failureReason?: string;
  paypalOrderId?: string;
  status?: string;
}

export interface PaymentStatus {
  confirming?: boolean;
  orderId?: string;
  orderNumber?: string;
  orderPaymentStatus?: OrderPaymentStatusValue;
  orderStatus?: string;
  payable?: boolean;
  payableUntil?: string;
  payment?: PaymentAttempt | null;
  total?: Money;
}

export type PaymentStatusValue =
  | 'CREATED'
  | 'APPROVED'
  | 'CAPTURED'
  | 'PENDING'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export type OrderPaymentStatusValue =
  | 'UNPAID'
  | 'PENDING'
  | 'PAID'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type AdminOrderStatusValue =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_PENDING_REVIEW'
  | 'PAID'
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'CUSTOMS_CLEARANCE'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED_TO_ORIGIN'
  | 'ON_HOLD'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'EXPIRED';

export type PaymentPlatformValue = 'WEB' | 'ANDROID';

export type OrderReviewReasonValue =
  | 'AMOUNT_MISMATCH'
  | 'REFERENCE_MISMATCH'
  | 'PAID_AFTER_EXPIRY'
  | 'STOCK_NOT_HELD'
  | 'DUPLICATE_PAYMENT'
  | 'REFUNDED_IN_PAYPAL'
  | 'REFUND_FAILED'
  | 'CHARGEBACK'
  | 'FRAUD_RISK';

export type RefundStatusValue = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface Refund {
  amount?: Money | null;
  createdAt?: string | null;
  failureReason?: string | null;
  paymentId?: string | null;
  paypalRefundId?: string | null;
  publicId: string;
  reason?: string | null;
  requestedBy?: string | null;
  status?: RefundStatusValue | string | null;
}

export interface AdminPayment {
  amount?: Money | null;
  capturedAmount?: Money | null;
  capturedAt?: string | null;
  createdAt?: string | null;
  failureReason?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
  orderPaymentStatus?: OrderPaymentStatusValue | string | null;
  orderReviewReason?: OrderReviewReasonValue | string | null;
  orderStatus?: AdminOrderStatusValue | string | null;
  payerEmail?: string | null;
  payerId?: string | null;
  paypalCaptureId?: string | null;
  paypalOrderId?: string | null;
  platform?: PaymentPlatformValue | string | null;
  publicId: string;
  refundedAmount?: Money | null;
  refunds?: Refund[] | null;
  reversedAt?: string | null;
  settlesOrder?: boolean | null;
  status?: PaymentStatusValue | string | null;
  updatedAt?: string | null;
}

export interface PaginatedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PaymentSearchParams {
  status?: PaymentStatusValue | '';
  from?: string;
  to?: string;
  orderNumber?: string;
  paypalId?: string;
  page?: number;
  size?: number;
  sort?: string[];
}

export interface RefundRequestPayload {
  amount?: number;
  paymentId?: string;
  reason: string;
}

export interface PaymentSummaryCounts {
  total: number;
  captured: number;
  pending: number;
  failed: number;
  refunded: number;
}
