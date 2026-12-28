import type { Money } from './category.types';
import type { OrderGift } from './order.types';

export type WarehouseOrderStatus =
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

export type ServiceLevel = 'STANDARD' | 'EXPRESS';

export type ShipmentStatus =
  | 'READY'
  | 'PICKING'
  | 'PACKED'
  | 'BOOKED'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'CUSTOMS_CLEARANCE'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED_TO_ORIGIN'
  | 'CANCELLED';

export type ShipmentKind = 'ORIGINAL' | 'RESHIP';

export type DocumentType = 'CUSTOMER_INVOICE' | 'COMMERCIAL_INVOICE' | 'PACKING_LIST';

export interface WarehouseShippingAddress {
  city?: string | null;
  country?: string | null;
  fullName?: string | null;
  line1?: string | null;
  line2?: string | null;
  phone?: string | null;
  state?: string | null;
  zip?: string | null;
}

export interface PickLine {
  barcode?: string | null;
  batchNo?: string | null;
  expiryDate?: string | null;
  picked: number;
  productName?: string | null;
  required: number;
  sku?: string | null;
  variantName?: string | null;
}

export interface ShipmentCost {
  amount?: string | number | null;
  amountMinor?: number | null;
  currency?: string | null;
}

export interface ShipmentCostRequest {
  amount: number;
  currency: 'USD' | 'INR';
}

export interface WarehouseGoodsReceiptLineRequest {
  batchNo: string;
  /** Required for food; leave out for clothing. */
  expiryDate?: string;
  manufacturingDate: string;
  purchaseOrderItemId: string;
  quantity: number;
}

export interface WarehouseGoodsReceiptRequest {
  lines: WarehouseGoodsReceiptLineRequest[];
  notes?: string;
  purchaseOrderId: string;
}

export interface WarehouseGoodsReceipt {
  batches?: WarehouseStockBatch[];
  grnNumber?: string;
  notes?: string | null;
  poNumber?: string;
  publicId?: string;
  purchaseOrderId?: string;
  purchaseOrderStatus?: string;
  receivedAt?: string;
}

export interface WarehouseQcRequest {
  notes?: string;
  result: 'PASSED' | 'FAILED';
}

export interface WarehouseWriteOffRequest {
  quantity: number;
  reason: string;
  type: 'DAMAGE' | 'EXPIRED';
}

export interface WarehouseStockAdjustmentRequest {
  batchId: string;
  quantityDelta: number;
  reason: string;
}

export interface WarehouseStockLookupQuery {
  barcode?: string;
  sku?: string;
}

export interface WarehouseStockBatch {
  batchNo?: string;
  createdAt?: string;
  daysToExpiry?: number | null;
  expiryDate?: string | null;
  manufacturingDate?: string | null;
  productName?: string;
  publicId?: string;
  qcCheckedAt?: string | null;
  qcNotes?: string | null;
  qcStatus?: string;
  qtyAvailable?: number;
  qtyDamaged?: number;
  qtyFree?: number;
  qtyReceived?: number;
  qtyReserved?: number;
  sellable?: boolean;
  sku?: string;
  status?: string;
  unitCost?: Money | null;
  variantId?: string;
  variantName?: string;
  warehouseCode?: string;
}

export interface WarehouseStockSummary {
  damaged?: number;
  lowStockThreshold?: number;
  nextExpiry?: string | null;
  onHand?: number;
  productName?: string;
  reserved?: number;
  sellable?: number;
  sku?: string;
  stockStatus?: string;
  variantId?: string;
  variantName?: string;
}

export interface WarehouseStockLookup {
  barcode?: string | null;
  batches: WarehouseStockBatch[];
  summary: WarehouseStockSummary | null;
}

export interface Fulfilment {
  boxName?: string | null;
  carrier?: string | null;
  grossWeightG?: number | null;
  heightMm?: number | null;
  kind?: ShipmentKind | string | null;
  lengthMm?: number | null;
  netWeightG?: number | null;
  picked?: boolean | null;
  picks?: PickLine[] | null;
  priorNoticeNumber?: string | null;
  priorNoticeRequired?: boolean | null;
  provider?: string | null;
  shipmentId?: string | null;
  shippedAt?: string | null;
  status?: ShipmentStatus | string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  widthMm?: number | null;
  shippingCost?: ShipmentCost | null;
}

export interface WarehouseOrder {
  createdAt?: string | null;
  /** Set for a gift: wrap it if asked, and put no prices in the box. */
  gift?: OrderGift | null;
  orderId: string;
  orderNumber: string;
  orderStatus: WarehouseOrderStatus | string;
  paidAt?: string | null;
  serviceLevel?: ServiceLevel | string | null;
  shipment?: Fulfilment | null;
  shippingAddress?: WarehouseShippingAddress | null;
}

export interface WarehouseOrderSummary {
  orderId: string;
  orderNumber: string;
  orderStatus: WarehouseOrderStatus | string;
  paidAt?: string | null;
  serviceLevel?: ServiceLevel | string | null;
  shipToState?: string | null;
}

export interface WarehouseOrderRow extends WarehouseOrderSummary {
  customerName?: string | null;
  detail?: WarehouseOrder | null;
  shipment?: Fulfilment | null;
  shippingAddress?: WarehouseShippingAddress | null;
}

export interface WarehouseOrderPage {
  content: WarehouseOrderRow[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  limited: boolean;
}

/** One order's currently-open parcel (ORIGINAL or RESHIP/replacement). */
export interface WarehouseShipmentRow extends WarehouseOrderSummary {
  customerName?: string | null;
  detail?: WarehouseOrder | null;
  shipment: Fulfilment;
  shippingAddress?: WarehouseShippingAddress | null;
}

export interface WarehouseShipmentPage {
  content: WarehouseShipmentRow[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  limited: boolean;
}

export interface ShipmentFilters {
  /** Matches order number, order id, shipment id, tracking number or carrier. */
  search: string;
  /** ORIGINAL, RESHIP (replacement) or empty for all. */
  kind: string;
  /** Shipment status filter or empty for all. */
  status: string;
}

export const EMPTY_SHIPMENT_FILTERS: ShipmentFilters = {
  search: '',
  kind: '',
  status: '',
};

export interface WarehouseOrderSummaryPage {
  content: WarehouseOrderSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ScanRequest {
  batchNo?: string;
  code: string;
  quantity?: number;
}

export interface PackRequest {
  boxName?: string;
  grossWeightG: number;
  heightMm: number;
  lengthMm: number;
  widthMm: number;
}

export interface PriorNoticeRequest {
  confirmationNumber: string;
}

export interface BookShipmentRequest {
  carrier?: string;
  provider: string;
  trackingNumber?: string;
  trackingUrl?: string;
}

export type TrackingStatus =
  | 'IN_TRANSIT'
  | 'CUSTOMS_CLEARANCE'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED_TO_ORIGIN';

export interface TrackingUpdateRequest {
  description: string;
  location?: string;
  occurredAt?: string;
  status: TrackingStatus;
}

export interface ShipmentEvent {
  description?: string | null;
  location?: string | null;
  occurredAt?: string | null;
  status?: ShipmentStatus | string | null;
}

export interface OrderDocument {
  createdAt?: string | null;
  documentNumber?: string | null;
  publicId: string;
  shipmentId?: string | null;
  sizeBytes?: number | null;
  type: DocumentType | string;
}

export interface WarehouseFilters {
  from: string;
  orderStatus: string;
  search: string;
  serviceLevel: string;
  shipmentStatus: string;
  to: string;
}

export interface WarehouseDashboardStats {
  delivered: number;
  documentsRequired: number;
  inTransit: number;
  pendingOrders: number;
  pendingPicking: number;
  pendingTrackingUpdates: number;
  pickingCompleted: number;
  pickingInProgress: number;
  processingOrders: number;
  priorNoticeRequired: number;
  readyForPacking: number;
  readyForPicking: number;
  readyToPack: number;
  readyToShip: number;
  replacementShipments: number;
  shipped: number;
  shippedOrders: number;
  totalShipments: number;
  totalAwaiting: number;
}

export const EMPTY_WAREHOUSE_FILTERS: WarehouseFilters = {
  from: '',
  orderStatus: '',
  search: '',
  serviceLevel: '',
  shipmentStatus: '',
  to: '',
};

export const EMPTY_WAREHOUSE_STATS: WarehouseDashboardStats = {
  delivered: 0,
  documentsRequired: 0,
  inTransit: 0,
  pendingOrders: 0,
  pendingPicking: 0,
  pendingTrackingUpdates: 0,
  pickingCompleted: 0,
  pickingInProgress: 0,
  processingOrders: 0,
  priorNoticeRequired: 0,
  readyForPacking: 0,
  readyForPicking: 0,
  readyToPack: 0,
  readyToShip: 0,
  replacementShipments: 0,
  shipped: 0,
  shippedOrders: 0,
  totalShipments: 0,
  totalAwaiting: 0,
};
