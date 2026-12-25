import type { BadgeTone } from './payments';
import { orderStatusTone } from './payments';
import { humanizeOrderStatus } from './orders';
import { normalizeRole } from './authHelpers';
import type {
  DocumentType,
  Fulfilment,
  PickLine,
  ServiceLevel,
  ShipmentEvent,
  ShipmentStatus,
  TrackingStatus,
  WarehouseOrderStatus,
  WarehouseShippingAddress,
} from '../types/warehouse.types';

import { downloadBlob } from './admin-orders';

export { downloadBlob, errorMessage, errorStatus } from './admin-orders';

export const WAREHOUSE_ROLES = ['WAREHOUSE_STAFF', 'ADMIN', 'SUPER_ADMIN'];

export function isWarehouseRole(role: unknown): boolean {
  return WAREHOUSE_ROLES.includes(normalizeRole(role));
}

export const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  READY: 'Ready',
  PICKING: 'Picking',
  PACKED: 'Packed',
  BOOKED: 'Booked',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'In Transit',
  CUSTOMS_CLEARANCE: 'Customs Clearance',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery Failed',
  RETURNED_TO_ORIGIN: 'Returned to Origin',
  CANCELLED: 'Cancelled',
};

export function shipmentStatusLabel(status?: string | null): string {
  if (!status) return 'Not started';
  return SHIPMENT_STATUS_LABELS[status] ?? humanizeOrderStatus(status);
}

export function shipmentStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'READY':
    case 'PICKING':
      return 'saffron';
    case 'PACKED':
    case 'BOOKED':
      return 'blue';
    case 'SHIPPED':
    case 'IN_TRANSIT':
    case 'CUSTOMS_CLEARANCE':
    case 'OUT_FOR_DELIVERY':
      return 'blue';
    case 'DELIVERED':
      return 'green';
    case 'DELIVERY_FAILED':
    case 'RETURNED_TO_ORIGIN':
    case 'CANCELLED':
      return 'red';
    default:
      return 'gray';
  }
}

export function warehouseOrderStatusLabel(status?: string | null): string {
  if (!status) return '—';
  return humanizeOrderStatus(status);
}

export function warehouseOrderStatusTone(status?: string | null): BadgeTone {
  return orderStatusTone(status);
}

export const ORDER_STATUS_OPTIONS: WarehouseOrderStatus[] = [
  'PAID',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'IN_TRANSIT',
  'CUSTOMS_CLEARANCE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_ORIGIN',
  'ON_HOLD',
  'CANCELLED',
  'REFUNDED',
  'EXPIRED',
  'PENDING_PAYMENT',
  'PAYMENT_PENDING_REVIEW',
];

export const SHIPMENT_STATUS_OPTIONS: ShipmentStatus[] = [
  'READY',
  'PICKING',
  'PACKED',
  'BOOKED',
  'SHIPPED',
  'IN_TRANSIT',
  'CUSTOMS_CLEARANCE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_ORIGIN',
  'CANCELLED',
];

export const SERVICE_LEVEL_OPTIONS: ServiceLevel[] = ['STANDARD', 'EXPRESS'];

export const TRACKING_STATUS_OPTIONS: Array<{ label: string; value: TrackingStatus }> = [
  { label: 'In Transit', value: 'IN_TRANSIT' },
  { label: 'Customs Clearance', value: 'CUSTOMS_CLEARANCE' },
  { label: 'Out for Delivery', value: 'OUT_FOR_DELIVERY' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Delivery Failed', value: 'DELIVERY_FAILED' },
  { label: 'Returned to Origin', value: 'RETURNED_TO_ORIGIN' },
];

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  CUSTOMER_INVOICE: 'Customer Invoice',
  COMMERCIAL_INVOICE: 'Commercial Invoice',
  PACKING_LIST: 'Packing List',
};

export function documentTypeLabel(type?: DocumentType | string | null): string {
  if (!type) return 'Document';
  return DOCUMENT_TYPE_LABELS[type] ?? humanizeOrderStatus(type);
}

export function serviceLevelLabel(value?: string | null): string {
  if (!value) return '—';
  return humanizeOrderStatus(value);
}

export function pickLineRemaining(line: PickLine): number {
  return Math.max(0, Number(line.required || 0) - Number(line.picked || 0));
}

export interface PickingProgress {
  complete: boolean;
  percent: number;
  picked: number;
  required: number;
}

export function pickingProgress(shipment?: Fulfilment | null): PickingProgress {
  const lines = shipment?.picks ?? [];
  const required = lines.reduce((total, line) => total + (Number(line.required) || 0), 0);
  const picked = lines.reduce((total, line) => total + (Number(line.picked) || 0), 0);
  return {
    complete: required > 0 && picked >= required,
    percent: required > 0 ? Math.min(100, Math.round((picked / required) * 100)) : 0,
    picked,
    required,
  };
}

export function fulfilmentStatusLabel(orderStatus?: string | null, shipment?: Fulfilment | null): string {
  if (!shipment) {
    if (orderStatus === 'PAID') return 'Pending picking';
    if (orderStatus === 'PROCESSING') return 'Preparing shipment';
    if (orderStatus === 'PACKED') return 'Ready to ship';
    return warehouseOrderStatusLabel(orderStatus);
  }

  const progress = pickingProgress(shipment);
  if (shipment.status === 'PICKING' || shipment.status === 'READY') {
    if (progress.complete) return 'Picking complete · ready to pack';
    return `Picking ${progress.percent}%`;
  }
  if (shipment.status === 'PACKED') return 'Packed · ready to book';
  if (shipment.status === 'BOOKED') return 'Booked · ready to dispatch';
  if (shipment.status === 'SHIPPED') return 'Dispatched';
  return shipmentStatusLabel(shipment.status);
}

export function formatWeight(value?: number | null): string {
  return value == null ? '—' : `${value.toLocaleString()} g`;
}

export function formatFileSize(value?: number | null): string {
  if (value == null || value <= 0) return '—';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function shipmentKindLabel(kind?: string | null): string {
  if (!kind) return '—';
  if (kind === 'ORIGINAL') return 'Original';
  if (kind === 'RESHIP') return 'Replacement (RESHIP)';
  return humanizeOrderStatus(kind);
}

/**
 * Opens an authenticated PDF/blob in a new browser tab. Falls back to a download
 * when the browser blocks the popup so warehouse staff are never left empty handed.
 */
export function openBlob(blob: Blob, filename = 'document.pdf'): void {
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) {
    downloadBlob(blob, filename);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  try {
    win.opener = null;
  } catch {
    /* cross-origin tab opened by the browser; safe to ignore */
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function formatDimensions(shipment?: Fulfilment | null): string {
  const values = [shipment?.lengthMm, shipment?.widthMm, shipment?.heightMm];
  if (values.some((value) => value == null)) return '—';
  return `${values[0]} × ${values[1]} × ${values[2]} mm`;
}

export function formatAddress(address?: WarehouseShippingAddress | null): string {
  if (!address) return '—';
  return [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.zip,
    address.country,
  ].filter(Boolean).join(', ') || '—';
}

export function sortShipmentEvents(events?: ShipmentEvent[] | null): ShipmentEvent[] {
  return [...(events ?? [])].sort((left, right) => {
    const leftTime = left.occurredAt ? new Date(left.occurredAt).getTime() : 0;
    const rightTime = right.occurredAt ? new Date(right.occurredAt).getTime() : 0;
    return (Number.isNaN(leftTime) ? 0 : leftTime) - (Number.isNaN(rightTime) ? 0 : rightTime);
  });
}

export function latestShipmentEvent(events?: ShipmentEvent[] | null): ShipmentEvent | null {
  const sorted = sortShipmentEvents(events);
  return sorted.length ? sorted[sorted.length - 1] : null;
}

/** The backend's exact problem+json errorCode (e.g. STOCK_NOT_ALLOCATED), or '' when absent. */
export function warehouseApiErrorCode(error: unknown): string {
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  return typeof code === 'string' ? code.trim().toUpperCase() : '';
}

export function warehouseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const record = error as Record<string, unknown>;
  const data = record.data && typeof record.data === 'object'
    ? record.data as Record<string, unknown>
    : null;
  if (!data) return '';
  const candidates = [data.code, data.error, data.reason, data.message, data.detail];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().toUpperCase();
  }
  return '';
}

export function hasWarehouseErrorCode(error: unknown, code: string): boolean {
  return warehouseErrorCode(error).includes(code);
}

export function formatTrackingTimestamp(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

/**
 * Formats a date for a `datetime-local` input (with `step="1"`) as local
 * YYYY-MM-DDTHH:mm:ss. Pass a saved timestamp to keep it unchanged; omit it to
 * use the current local date and time.
 */
export function localDateTimeValue(date: Date | string = new Date()): string {
  const source = typeof date === 'string' ? new Date(date) : date;
  const value = Number.isNaN(source.getTime()) ? new Date() : source;
  const offset = value.getTimezoneOffset() * 60000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 19);
}
