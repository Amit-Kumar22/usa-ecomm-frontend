import { apiFetch, apiFetchBlob } from '../lib/api';
import { buildPurchaseOrderQuery, unwrapEntityPayload, unwrapPagePayload } from '../lib/procurement';
import type { InventoryAdjustment } from '../types/inventory.types';
import type {
  PurchaseOrder,
  PurchaseOrderListQuery,
  PurchaseOrderPage,
} from '../types/procurement.types';
import type {
  BookShipmentRequest,
  OrderDocument,
  PackRequest,
  PriorNoticeRequest,
  ScanRequest,
  TrackingUpdateRequest,
  WarehouseOrder,
  WarehouseOrderSummary,
  WarehouseOrderSummaryPage,
  WarehouseGoodsReceipt,
  WarehouseGoodsReceiptRequest,
  WarehouseStockAdjustmentRequest,
  WarehouseStockLookup,
  WarehouseStockLookupQuery,
  WarehouseWriteOffRequest,
  WarehouseQcRequest,
  ShipmentCostRequest,
} from '../types/warehouse.types';

const BASE = '/api/v1/warehouse';

export async function getWarehousePurchaseOrders(
  params: PurchaseOrderListQuery = {},
  token?: string | null,
  signal?: AbortSignal,
): Promise<PurchaseOrderPage> {
  const raw = await apiFetch<unknown>(
    `${BASE}/purchase-orders?${buildPurchaseOrderQuery(params)}`,
    { cache: 'no-store', signal },
    token,
  );
  return unwrapPagePayload<PurchaseOrder>(raw);
}

export async function getWarehousePurchaseOrderById(
  purchaseOrderId: string,
  token?: string | null,
  signal?: AbortSignal,
): Promise<PurchaseOrder> {
  const raw = await apiFetch<unknown>(
    `${BASE}/purchase-orders/${encodeURIComponent(purchaseOrderId)}`,
    { cache: 'no-store', signal },
    token,
  );
  return unwrapEntityPayload<PurchaseOrder>(raw);
}

export async function createWarehouseGoodsReceipt(
  payload: WarehouseGoodsReceiptRequest,
  token?: string | null,
): Promise<WarehouseGoodsReceipt> {
  const raw = await apiFetch<unknown>(
    `${BASE}/goods-receipts`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return unwrapEntityPayload<WarehouseGoodsReceipt>(raw);
}

export async function submitBatchQC(
  batchId: string,
  payload: WarehouseQcRequest,
  token?: string | null,
): Promise<unknown> {
  return apiFetch<unknown>(
    `${BASE}/batches/${encodeURIComponent(batchId)}/qc`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function createBatchWriteOff(
  batchId: string,
  payload: WarehouseWriteOffRequest,
  token?: string | null,
): Promise<unknown> {
  return apiFetch<unknown>(
    `${BASE}/batches/${encodeURIComponent(batchId)}/write-offs`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function getWarehouseStock(
  params: WarehouseStockLookupQuery = {},
  token?: string | null,
  signal?: AbortSignal,
): Promise<WarehouseStockLookup> {
  const query = new URLSearchParams();
  if (params.sku?.trim()) query.set('sku', params.sku.trim());
  if (params.barcode?.trim()) query.set('barcode', params.barcode.trim());
  const suffix = query.toString();
  const raw = await apiFetch<unknown>(
    `${BASE}/stock${suffix ? `?${suffix}` : ''}`,
    { cache: 'no-store', signal },
    token,
  );
  const unwrapped = unwrapEntityPayload<unknown>(raw);
  if (!isObjectRecord(unwrapped) || !Array.isArray(unwrapped.batches)) {
    throw new Error('Unexpected warehouse stock response: expected a batches array.');
  }
  if (!unwrapped.batches.every(isObjectRecord)) {
    throw new Error('Unexpected warehouse stock response: a batch record is invalid.');
  }
  if (!('summary' in unwrapped)) {
    throw new Error('Unexpected warehouse stock response: the summary is missing.');
  }
  const summary = unwrapped.summary;
  if (summary !== undefined && summary !== null && !isObjectRecord(summary)) {
    throw new Error('Unexpected warehouse stock response: the summary is invalid.');
  }
  return {
    barcode: typeof unwrapped.barcode === 'string' ? unwrapped.barcode : null,
    batches: unwrapped.batches as WarehouseStockLookup['batches'],
    summary: summary == null ? null : summary as NonNullable<WarehouseStockLookup['summary']>,
  };
}

export async function refreshWarehouseStockForSkus(
  skus: string[],
  token?: string | null,
): Promise<void> {
  const uniqueSkus = Array.from(new Set(skus.map((sku) => sku.trim()).filter(Boolean)));
  await Promise.all(uniqueSkus.map((sku) => getWarehouseStock({ sku }, token)));
}

export async function updateWarehouseShipmentCost(
  shipmentId: string,
  payload: ShipmentCostRequest,
  token?: string | null,
): Promise<unknown> {
  return apiFetch<unknown>(
    `${BASE}/shipments/${encodeURIComponent(shipmentId)}/cost`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
}

export async function createWarehouseStockAdjustment(
  payload: WarehouseStockAdjustmentRequest,
  token?: string | null,
): Promise<InventoryAdjustment> {
  const raw = await apiFetch<unknown>(
    `${BASE}/stock-adjustments`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return unwrapEntityPayload<InventoryAdjustment>(raw);
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function unwrap(value: unknown): unknown {
  if (isRecord(value) && 'data' in value) return value.data;
  if (isRecord(value) && 'result' in value) return value.result;
  return value;
}

function normalizeOrder(raw: unknown): WarehouseOrder {
  const source = unwrap(raw) as any;
  const order = isRecord(source?.order) ? source.order : source;
  return {
    orderId: String(order?.orderId ?? ''),
    orderNumber: String(order?.orderNumber ?? ''),
    orderStatus: String(order?.orderStatus ?? ''),
    createdAt: order?.createdAt ? String(order.createdAt) : null,
    gift: order?.gift ?? null,
    paidAt: order?.paidAt ? String(order.paidAt) : null,
    serviceLevel: order?.serviceLevel ?? null,
    shipment: order?.shipment ?? null,
    shippingAddress: order?.shippingAddress ?? null,
  };
}

function normalizeSummary(raw: any): WarehouseOrderSummary {
  return {
    orderId: String(raw?.orderId ?? ''),
    orderNumber: String(raw?.orderNumber ?? ''),
    orderStatus: String(raw?.orderStatus ?? ''),
    paidAt: raw?.paidAt ? String(raw.paidAt) : null,
    serviceLevel: raw?.serviceLevel ?? null,
    shipToState: raw?.shipToState ? String(raw.shipToState) : null,
  };
}

function normalizePage(raw: unknown): WarehouseOrderSummaryPage {
  const page = unwrapPagePayload<any>(raw);
  return { ...page, content: page.content.map(normalizeSummary) };
}

function normalizeDocuments(raw: unknown): OrderDocument[] {
  const source = unwrap(raw);
  return Array.isArray(source)
    ? source.map((doc: any) => ({
      createdAt: doc?.createdAt ? String(doc.createdAt) : null,
      documentNumber: doc?.documentNumber ? String(doc.documentNumber) : null,
      publicId: String(doc?.publicId ?? ''),
      shipmentId: doc?.shipmentId ? String(doc.shipmentId) : null,
      sizeBytes: typeof doc?.sizeBytes === 'number' ? doc.sizeBytes : null,
      type: String(doc?.type ?? ''),
    }))
    : [];
}

async function orderAction(
  path: string,
  method: 'POST' | 'PUT',
  body: unknown,
  token?: string | null,
): Promise<WarehouseOrder> {
  const raw = await apiFetch<unknown>(
    `${BASE}${path}`,
    {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    token,
  );
  return normalizeOrder(raw);
}

export const warehouseService = {
  getWarehousePurchaseOrders,
  getWarehousePurchaseOrderById,
  createWarehouseGoodsReceipt,
  submitBatchQC,
  createBatchWriteOff,
  getWarehouseStock,
  createWarehouseStockAdjustment,
  updateWarehouseShipmentCost,

  async listOrders(
    params: { page?: number; size?: number; status?: string },
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<WarehouseOrderSummaryPage> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    const raw = await apiFetch<unknown>(
      `${BASE}/orders?${query.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
    return normalizePage(raw);
  },

  async getOrder(
    orderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<WarehouseOrder> {
    const raw = await apiFetch<unknown>(
      `${BASE}/orders/${encodeURIComponent(orderId)}`,
      { cache: 'no-store', signal },
      token,
    );
    return normalizeOrder(raw);
  },

  /** When an order was paid, read from the queue; null once the order has left it. */
  async findOrderPaidAt(
    orderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<string | null> {
    for (let page = 0; ; page += 1) {
      const result = await warehouseService.listOrders({ page, size: 100 }, token, signal);
      const match = result.content.find((summary) => summary.orderId === orderId);
      if (match) return match.paidAt ?? null;
      if (!result.content.length || page + 1 >= result.totalPages) return null;
    }
  },

  startPicking(orderId: string, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/start-picking`, 'POST', undefined, token);
  },

  scan(orderId: string, payload: ScanRequest, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/scan`, 'POST', payload, token);
  },

  pack(orderId: string, payload: PackRequest, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/pack`, 'POST', payload, token);
  },

  savePriorNotice(orderId: string, payload: PriorNoticeRequest, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/prior-notice`, 'PUT', payload, token);
  },

  book(orderId: string, payload: BookShipmentRequest, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/book`, 'POST', payload, token);
  },

  cancelBooking(orderId: string, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/cancel-booking`, 'POST', undefined, token);
  },

  ship(orderId: string, token?: string | null) {
    return orderAction(`/orders/${encodeURIComponent(orderId)}/ship`, 'POST', undefined, token);
  },

  track(shipmentId: string, payload: TrackingUpdateRequest, token?: string | null) {
    return orderAction(
      `/shipments/${encodeURIComponent(shipmentId)}/tracking`,
      'POST',
      payload,
      token,
    );
  },

  async listDocuments(
    orderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<OrderDocument[]> {
    const raw = await apiFetch<unknown>(
      `${BASE}/orders/${encodeURIComponent(orderId)}/documents`,
      { cache: 'no-store', signal },
      token,
    );
    return normalizeDocuments(raw);
  },

  async createDocuments(
    orderId: string,
    token?: string | null,
  ): Promise<OrderDocument[]> {
    const raw = await apiFetch<unknown>(
      `${BASE}/orders/${encodeURIComponent(orderId)}/documents`,
      { method: 'POST' },
      token,
    );
    return normalizeDocuments(raw);
  },

  downloadDocument(documentId: string, token?: string | null) {
    return apiFetchBlob(
      `${BASE}/documents/${encodeURIComponent(documentId)}`,
      { cache: 'no-store' },
      token,
    );
  },
};
