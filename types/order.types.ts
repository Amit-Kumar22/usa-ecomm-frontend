import type { Money } from './category.types';

export interface OrderListItem {
  createdAt: string;
  itemCount: number;
  orderNumber: string;
  paymentStatus: string;
  publicId: string;
  status: string;
  total: Money;
}

export interface OrderListResponse {
  content: OrderListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface DeliveryEstimate {
  label?: string | null;
  maxBusinessDays?: number | null;
  minBusinessDays?: number | null;
}

export interface OrderItem {
  couponDiscount?: Money | null;
  dutyRatePercent?: number | null;
  hsCode?: string | null;
  importDuty?: Money | null;
  netAmount?: Money | null;
  productId?: string | null;
  productName?: string | null;
  quantity?: number | null;
  regularUnitPrice?: Money | null;
  sku?: string | null;
  unitPrice?: Money | null;
  variantId?: string | null;
  variantName?: string | null;
}

export interface OrderPricingBreakdown {
  couponDiscount?: Money | null;
  customsFees?: Money | null;
  freeShippingApplied?: boolean | null;
  importDuties?: Money | null;
  itemDiscount?: Money | null;
  itemsSubtotal?: Money | null;
  packagingFee?: Money | null;
  salesTax?: Money | null;
  shippingFee?: Money | null;
  total?: Money | null;
}

export interface OrderShippingAddress {
  city?: string | null;
  country?: string | null;
  fullName?: string | null;
  line1?: string | null;
  line2?: string | null;
  phone?: string | null;
  state?: string | null;
  zip?: string | null;
}

export interface OrderParcel {
  boxWeightG?: number | null;
  chargeableWeightG?: number | null;
  itemsWeightG?: number | null;
  volumetricWeightG?: number | null;
}

export interface OrderPayment {
  amount?: Money | null;
  expiresAt?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
}

export interface Order {
  couponCode?: string | null;
  createdAt?: string | null;
  deliveryEstimate?: DeliveryEstimate | null;
  incoterm?: string | null;
  items?: OrderItem[] | null;
  orderNumber?: string | null;
  parcel?: OrderParcel | null;
  payment?: OrderPayment | null;
  paymentStatus?: string | null;
  pricing?: OrderPricingBreakdown | null;
  publicId: string;
  serviceLevel?: string | null;
  shippingAddress?: OrderShippingAddress | null;
  status?: string | null;
}

export interface OrderTimelineEvent {
  at?: string | null;
  status?: string | null;
}

export interface OrderShipmentEvent {
  description?: string | null;
  location?: string | null;
  occurredAt?: string | null;
  status?: string | null;
}

export interface OrderShipment {
  carrier?: string | null;
  deliveredAt?: string | null;
  events?: OrderShipmentEvent[] | null;
  kind?: string | null;
  shipmentId?: string | null;
  shippedAt?: string | null;
  status?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
}

export interface OrderDetailsResponse {
  cancellable?: boolean;
  invoiceAvailable?: boolean;
  order: Order;
  reportIssuesUntil?: string | null;
  shipments?: OrderShipment[] | null;
  timeline?: OrderTimelineEvent[] | null;
}

export interface CancelOrderRequest {
  reason: string;
}
