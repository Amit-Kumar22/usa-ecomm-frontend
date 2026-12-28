import type { Money } from './category.types';
import type { OrderGift } from './order.types';

export type { Address, AddressFormErrors, AddressRequest, AddressType } from './address.types';

/** POST /api/v1/checkout/preview — CheckoutPreviewRequest (OpenAPI). */
export interface CheckoutPreviewRequest {
  addressId: string;
  couponCode?: string;
  /** Whole loyalty points to use, minimum 0. Omitted when none are used. */
  redeemPoints?: number;
  serviceLevel: 'STANDARD' | 'EXPRESS';
  /** Use the store credit balance. Omitted (server default false) when not used. */
  useStoreCredit?: boolean;
}

export interface DeliveryEstimate {
  label?: string;
  maxBusinessDays?: number;
  minBusinessDays?: number;
}

export interface ShippingOption {
  deliveryEstimate?: DeliveryEstimate;
  fee?: Money;
  serviceLevel?: 'STANDARD' | 'EXPRESS';
}

export interface ShippingAddress {
  city?: string;
  country?: string;
  fullName?: string;
  line1?: string;
  line2?: string;
  phone?: string;
  state?: string;
  zip?: string;
}

export interface Parcel {
  boxWeightG?: number;
  chargeableWeightG?: number;
  itemsWeightG?: number;
  volumetricWeightG?: number;
}

export interface OrderItem {
  couponDiscount?: Money;
  dutyRatePercent?: number;
  hsCode?: string;
  importDuty?: Money;
  netAmount?: Money;
  productId?: string;
  productName?: string;
  quantity?: number;
  regularUnitPrice?: Money;
  sku?: string;
  unitPrice?: Money;
  variantId?: string;
  variantName?: string;
}

/**
 * USD. total = itemsSubtotal - itemDiscount - comboDiscount - couponDiscount + shippingFee
 * + packagingFee + importDuties + customsFees + salesTax - pointsDiscount - storeCredit.
 * total is what PayPal charges.
 */
export interface PriceBreakdown {
  /** Saving from combo offers (buy-together deals). */
  comboDiscount?: Money;
  couponDiscount?: Money;
  customsFees?: Money;
  freeShippingApplied?: boolean;
  importDuties?: Money;
  itemDiscount?: Money;
  itemsSubtotal?: Money;
  packagingFee?: Money;
  /** Loyalty points used, as money. */
  pointsDiscount?: Money;
  salesTax?: Money;
  shippingFee?: Money;
  /** Store credit used (gift cards, goodwill). */
  storeCredit?: Money;
  /** The final amount PayPal charges, after points and store credit. */
  total?: Money;
}

/** A combo offer found in the cart — AppliedCombo (OpenAPI). Its saving is in pricing.comboDiscount. */
export interface AppliedCombo {
  comboId?: string;
  name?: string;
  saving?: Money;
  /** Complete sets in the cart. */
  sets?: number;
  slug?: string;
}

/** Points and store credit for this checkout — CheckoutRewards (OpenAPI). */
export interface CheckoutRewards {
  /** Most points this order can use; 0 when none. */
  maxRedeemablePoints?: number;
  minRedeemPoints?: number;
  pointsBalance?: number;
  pointsEnabled?: boolean;
  /** Points used in this preview. */
  pointsRedeemed?: number;
  /** Points this order earns once delivered. */
  pointsToEarn?: number;
  /** Points worth USD 1. */
  redeemPointsPerDollar?: number;
  storeCreditBalance?: Money;
  storeCreditEnabled?: boolean;
}

export interface CheckoutPreview {
  combos?: AppliedCombo[];
  couponCode?: string;
  deliveryEstimate?: DeliveryEstimate;
  incoterm?: string;
  items?: OrderItem[];
  parcel?: Parcel;
  pricing?: PriceBreakdown;
  rewards?: CheckoutRewards;
  serviceLevel?: 'STANDARD' | 'EXPRESS';
  shippingAddress?: ShippingAddress;
  shippingOptions?: ShippingOption[];
}

/** Longest gift message the API accepts. */
export const GIFT_MESSAGE_MAX_LENGTH = 300;

/** Sends the order as a gift — GiftOptions (OpenAPI). The packing list then shows no prices. */
export interface GiftOptions {
  /** Plain text for the recipient, printed on the packing list. */
  message?: string;
  /** Free gift wrapping; server default false. */
  wrap?: boolean;
}

/** What the customer chose in "Is this a gift?"; giftRequest() turns it into the request. */
export interface GiftChoice {
  isGift: boolean;
  message: string;
  wrap: boolean;
}

/** POST /api/v1/orders — CreateOrderRequest (OpenAPI). */
export interface CreateOrderRequest {
  addressId: string;
  couponCode?: string;
  /** pricing.total.amount from the preview the customer accepted; refused (409) if it changed. */
  expectedTotal: number;
  /** Omitted when the order is not a gift. */
  gift?: GiftOptions;
  /** Loyalty points to use; see rewards.maxRedeemablePoints in the preview. */
  redeemPoints?: number;
  serviceLevel: 'STANDARD' | 'EXPRESS';
  /** Use the store credit balance (gift cards, goodwill). */
  useStoreCredit?: boolean;
}

export interface OrderPayment {
  amount?: Money;
  expiresAt?: string;
  orderId?: string;
  orderNumber?: string;
}

export interface Order {
  couponCode?: string;
  createdAt?: string;
  deliveryEstimate?: DeliveryEstimate;
  /** Set when the order is a gift. */
  gift?: OrderGift | null;
  incoterm?: string;
  items?: OrderItem[];
  orderNumber?: string;
  parcel?: Parcel;
  payment?: OrderPayment | null;
  pricing?: PriceBreakdown;
  publicId?: string;
  serviceLevel?: 'STANDARD' | 'EXPRESS';
  shippingAddress?: ShippingAddress;
  /** PENDING_PAYMENT for a new order. */
  status?: string;
  paymentStatus?: string;
}
