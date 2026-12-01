import type { Money } from './category.types';

export interface Address {
  addressType?: 'HOME' | 'WORK' | 'OTHER';
  city?: string;
  country?: string;
  createdAt?: string;
  defaultAddress?: boolean;
  fullName?: string;
  line1?: string;
  line2?: string;
  phone?: string;
  publicId: string;
  state?: string;
  updatedAt?: string;
  zip?: string;
}

export interface AddressRequest {
  addressType: 'HOME' | 'WORK' | 'OTHER';
  city: string;
  defaultAddress?: boolean;
  fullName: string;
  line1: string;
  line2?: string;
  phone: string;
  state: string;
  zip: string;
}

export interface CheckoutPreviewRequest {
  addressId: string;
  couponCode?: string;
  serviceLevel: 'STANDARD' | 'EXPRESS';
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

export interface PriceBreakdown {
  couponDiscount?: Money;
  customsFees?: Money;
  freeShippingApplied?: boolean;
  importDuties?: Money;
  itemDiscount?: Money;
  itemsSubtotal?: Money;
  packagingFee?: Money;
  salesTax?: Money;
  shippingFee?: Money;
  total?: Money;
}

export interface CheckoutPreview {
  couponCode?: string;
  deliveryEstimate?: DeliveryEstimate;
  incoterm?: string;
  items?: OrderItem[];
  parcel?: Parcel;
  pricing?: PriceBreakdown;
  serviceLevel?: 'STANDARD' | 'EXPRESS';
  shippingAddress?: ShippingAddress;
  shippingOptions?: ShippingOption[];
}

export interface CreateOrderRequest {
  addressId: string;
  couponCode?: string;
  expectedTotal: number;
  serviceLevel: 'STANDARD' | 'EXPRESS';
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
  incoterm?: string;
  items?: OrderItem[];
  orderNumber?: string;
  parcel?: Parcel;
  payment?: OrderPayment | null;
  pricing?: PriceBreakdown;
  publicId?: string;
  serviceLevel?: 'STANDARD' | 'EXPRESS';
  shippingAddress?: ShippingAddress;
  status?: string;
}
