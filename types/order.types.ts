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
  /** This line's share of combo savings. */
  comboDiscount?: Money | null;
  couponDiscount?: Money | null;
  dutyRatePercent?: number | null;
  hsCode?: string | null;
  importDuty?: Money | null;
  /** The order line's id, which returns refer to; not listed in Swagger. */
  itemId?: string | null;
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
  comboDiscount?: Money | null;
  couponDiscount?: Money | null;
  customsFees?: Money | null;
  freeShippingApplied?: boolean | null;
  importDuties?: Money | null;
  itemDiscount?: Money | null;
  itemsSubtotal?: Money | null;
  packagingFee?: Money | null;
  pointsDiscount?: Money | null;
  salesTax?: Money | null;
  shippingFee?: Money | null;
  storeCredit?: Money | null;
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

/** OrderGift (OpenAPI): the gift options an order was placed with. */
export interface OrderGift {
  message?: string | null;
  wrap?: boolean | null;
}

export interface Order {
  couponCode?: string | null;
  createdAt?: string | null;
  deliveryEstimate?: DeliveryEstimate | null;
  /** Set when the order is a gift. */
  gift?: OrderGift | null;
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

/** GuestTrackRequest (OpenAPI): both must match the order. */
export interface GuestTrackRequest {
  email: string;
  orderNumber: string;
}

export interface GuestOrderTrackingItem {
  productName?: string | null;
  quantity?: number | null;
  variantName?: string | null;
}

/**
 * GuestOrderTracking (OpenAPI), minus shipToCity and shipToState: the public
 * tracking page never shows where an order is going.
 */
export interface GuestOrderTracking {
  deliveryEstimate?: DeliveryEstimate | null;
  itemCount?: number | null;
  items?: GuestOrderTrackingItem[] | null;
  orderNumber: string;
  placedAt?: string | null;
  /** Parcels that have been sent, oldest first. */
  shipments?: Pick<OrderShipment, 'carrier' | 'deliveredAt' | 'kind' | 'shipmentId' | 'shippedAt' | 'status' | 'trackingNumber' | 'trackingUrl'>[] | null;
  status: string;
  /** Status changes, oldest first. */
  timeline?: OrderTimelineEvent[] | null;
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

export type PreorderHoldStatus = 'ACTIVE' | 'CONFIRMED' | 'ALLOCATED' | 'RELEASED';

/**
 * GET /api/v1/me/preorders and GET /api/v1/admin/preorders/orders — PreorderHold (OpenAPI): pre-ordered units of an order.
 * ACTIVE: not paid yet; CONFIRMED: paid, waiting for stock; ALLOCATED: stock set aside;
 * RELEASED: cancelled or expired.
 */
export interface PreorderHold {
  allocatedAt?: string | null;
  createdAt?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
  productName?: string | null;
  quantity?: number | null;
  shipsOn?: string | null;
  sku?: string | null;
  status?: PreorderHoldStatus | string | null;
  variantId?: string | null;
  variantName?: string | null;
}
