import { apiFetch, apiFetchBlob } from '../lib/api';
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
} from '../types/warehouse.types';

const BASE = '/api/v1/warehouse';

function isRecord(value: unknown): value is Record<string, any> {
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
  const source = unwrap(raw) as any;
  return {
    content: Array.isArray(source?.content) ? source.content.map(normalizeSummary) : [],
    page: typeof source?.page === 'number' ? source.page : 0,
    size: typeof source?.size === 'number' ? source.size : 20,
    totalElements: typeof source?.totalElements === 'number' ? source.totalElements : 0,
    totalPages: typeof source?.totalPages === 'number' ? source.totalPages : 0,
  };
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
