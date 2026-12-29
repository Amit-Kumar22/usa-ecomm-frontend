'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { errorMessage, pickingProgress } from '../lib/warehouse';
import { warehouseService } from '../services/warehouse.service';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import type {
  OrderDocument,
  ShipmentEvent,
  ShipmentFilters,
  WarehouseDashboardStats,
  WarehouseFilters,
  WarehouseOrder,
  WarehouseOrderPage,
  WarehouseOrderRow,
  WarehouseOrderSummary,
  WarehouseShipmentPage,
  WarehouseShipmentRow,
} from '../types/warehouse.types';
import { EMPTY_WAREHOUSE_STATS } from '../types/warehouse.types';

const SCAN_PAGE_SIZE = 100;
const MAX_SCAN_PAGES = 30;
const MAX_DETAIL_LOOKUPS = 600;
const DETAIL_BATCH = 6;
const DASHBOARD_PAGE_CAP = 10;
const DASHBOARD_DETAIL_CAP = 500;
const DOCUMENT_CHECK_CAP = 120;

// The warehouse list endpoint only accepts these order statuses as query values.
// Later fulfillment statuses are filtered from the fetched order summaries instead.
const SERVER_ORDER_STATUS_FILTERS = new Set(['PAID', 'PROCESSING', 'PACKED']);

function hasLocalFilters(filters: WarehouseFilters): boolean {
  return Boolean(
    filters.search.trim()
    || filters.shipmentStatus
    || filters.serviceLevel
    || filters.from
    || filters.to,
  );
}

function dateBound(value: string, end = false): number | null {
  if (!value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T${end ? '23:59:59.999' : '00:00:00'}` : value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function summaryMatches(summary: WarehouseOrderSummary, filters: WarehouseFilters): boolean {
  const search = filters.search.trim().toLowerCase();
  if (search && !summary.orderNumber.toLowerCase().includes(search)) return false;
  if (filters.orderStatus && summary.orderStatus !== filters.orderStatus) return false;
  if (filters.serviceLevel && summary.serviceLevel !== filters.serviceLevel) return false;

  const from = dateBound(filters.from);
  const to = dateBound(filters.to, true);
  if (from !== null || to !== null) {
    const paid = summary.paidAt ? new Date(summary.paidAt).getTime() : Number.NaN;
    if (Number.isNaN(paid)) return false;
    if (from !== null && paid < from) return false;
    if (to !== null && paid > to) return false;
  }
  return true;
}

function rowMatches(row: WarehouseOrderRow, filters: WarehouseFilters): boolean {
  if (!summaryMatches(row, filters)) return false;
  if (filters.shipmentStatus && row.shipment?.status !== filters.shipmentStatus) return false;
  return true;
}

async function enrichSummary(
  summary: WarehouseOrderSummary,
  token: string,
  signal: AbortSignal,
): Promise<WarehouseOrderRow> {
  try {
    const detail = await warehouseService.getOrder(summary.orderId, token, signal);
    return {
      ...summary,
      customerName: detail.shippingAddress?.fullName ?? null,
      detail,
      shipment: detail.shipment ?? null,
      shippingAddress: detail.shippingAddress ?? null,
    };
  } catch {
    return { ...summary, detail: null, shipment: null, shippingAddress: null };
  }
}

async function enrichRows(
  summaries: WarehouseOrderSummary[],
  token: string,
  signal: AbortSignal,
): Promise<WarehouseOrderRow[]> {
  const rows: WarehouseOrderRow[] = [];
  for (let start = 0; start < summaries.length; start += DETAIL_BATCH) {
    const batch = summaries.slice(start, start + DETAIL_BATCH);
    const enriched = await Promise.all(batch.map((summary) => enrichSummary(summary, token, signal)));
    rows.push(...enriched);
  }
  return rows;
}

async function fetchAllPages(
  status: string | undefined,
  token: string,
  signal: AbortSignal,
): Promise<{ content: WarehouseOrderSummary[]; limited: boolean }> {
  const first = await warehouseService.listOrders(
    { status, page: 0, size: SCAN_PAGE_SIZE },
    token,
    signal,
  );
  const pageCount = Math.min(first.totalPages, MAX_SCAN_PAGES);
  const content = [...first.content];

  for (let start = 1; start < pageCount; start += 5) {
    const pageNumbers = Array.from(
      { length: Math.min(5, pageCount - start) },
      (_, index) => start + index,
    );
    const pages = await Promise.all(pageNumbers.map((page) => (
      warehouseService.listOrders({ status, page, size: SCAN_PAGE_SIZE }, token, signal)
    )));
    pages.forEach((result) => content.push(...result.content));
  }

  return { content, limited: first.totalPages > MAX_SCAN_PAGES };
}

function createEmptyPage(page: number, size: number): WarehouseOrderPage {
  return { content: [], limited: false, page, size, totalElements: 0, totalPages: 0 };
}

export function useWarehouseOrders(
  page: number,
  size: number,
  filters: WarehouseFilters,
  refreshKey = 0,
) {
  const { accessToken } = useAuth();
  const [data, setData] = useState<WarehouseOrderPage>(() => createEmptyPage(page, size));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setData(createEmptyPage(page, size));
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    const serverStatus = SERVER_ORDER_STATUS_FILTERS.has(filters.orderStatus)
      ? filters.orderStatus
      : undefined;
    const local = hasLocalFilters(filters)
      || Boolean(filters.orderStatus && !serverStatus);
    const request = local
      ? (async () => {
        const all = await fetchAllPages(serverStatus, accessToken, controller.signal);
        const needsShipmentDetail = Boolean(filters.shipmentStatus);
        const lookupCount = needsShipmentDetail
          ? Math.min(all.content.length, MAX_DETAIL_LOOKUPS)
          : 0;
        const lookupRows = needsShipmentDetail
          ? await enrichRows(all.content.slice(0, lookupCount), accessToken, controller.signal)
          : [];
        const matched = needsShipmentDetail
          ? lookupRows.filter((row) => rowMatches(row, filters))
          : all.content.filter((summary) => summaryMatches(summary, filters));
        const totalPages = Math.ceil(matched.length / size);
        const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages - 1);
        const start = safePage * size;
        const pageSlice = matched.slice(start, start + size);
        const content = needsShipmentDetail
          ? pageSlice as WarehouseOrderRow[]
          : await enrichRows(pageSlice as WarehouseOrderSummary[], accessToken, controller.signal);
        return {
          content,
          limited: all.limited || lookupCount < all.content.length,
          page: safePage,
          size,
          totalElements: matched.length,
          totalPages,
        } satisfies WarehouseOrderPage;
      })()
      : warehouseService
        .listOrders({ status: serverStatus, page, size }, accessToken, controller.signal)
        // Orders leave the queue as they ship: if this page no longer exists, show the last one.
        .then((response) => (response.totalPages > 0 && page >= response.totalPages
          ? warehouseService.listOrders({ status: serverStatus, page: response.totalPages - 1, size }, accessToken, controller.signal)
          : response))
        .then(async (response) => ({
          content: await enrichRows(response.content, accessToken, controller.signal),
          limited: false,
          page: response.page,
          size: response.size,
          totalElements: response.totalElements,
          totalPages: response.totalPages,
        } satisfies WarehouseOrderPage));

    request
      .then((response) => {
        if (active) setData(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setData(createEmptyPage(page, size));
        setError(errorMessage(cause, 'Failed to load the fulfillment queue.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, page, size, filters, refreshKey, reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  return { data, loading, error, refresh };
}

export function useWarehouseDashboard(refreshKey = 0) {
  const { accessToken } = useAuth();
  const [stats, setStats] = useState<WarehouseDashboardStats>(EMPTY_WAREHOUSE_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [limited, setLimited] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setStats(EMPTY_WAREHOUSE_STATS);
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setLimited(false);

    (async () => {
      const queue = await fetchAllPages(undefined, accessToken, controller.signal);
      const byStatus = new Map<string, number>([['ALL', queue.content.length]]);
      queue.content.forEach((summary) => {
        byStatus.set(summary.orderStatus, (byStatus.get(summary.orderStatus) ?? 0) + 1);
      });
      const detailSummaries = queue.content.slice(0, DASHBOARD_DETAIL_CAP);
      const rows = await enrichRows(detailSummaries, accessToken, controller.signal);
      const details = rows
        .map((row) => row.detail)
        .filter((detail): detail is WarehouseOrder => Boolean(detail));

      let pickingCompleted = 0;
      let readyToPack = 0;
      let priorNoticeRequired = 0;
      let pendingOrders = 0;
      let readyForPicking = 0;
      let pickingInProgress = 0;
      let readyForPacking = 0;
      let readyToShipCount = 0;
      let replacementShipments = 0;
      let totalShipments = 0;
      let pendingTrackingUpdates = 0;
      const documentCandidates: WarehouseOrder[] = [];

      for (const detail of details) {
        const shipment = detail.shipment;
        const progress = pickingProgress(shipment);
        const status = shipment?.status ?? '';

        if (shipment) {
          totalShipments += 1;
          if (
            shipment.provider === 'MANUAL'
            && ['BOOKED', 'SHIPPED', 'IN_TRANSIT', 'CUSTOMS_CLEARANCE', 'OUT_FOR_DELIVERY'].includes(status)
          ) {
            pendingTrackingUpdates += 1;
          }
        }
        if (!shipment && detail.orderStatus === 'PAID') pendingOrders += 1;
        if (shipment?.status === 'READY' && progress.picked === 0) readyForPicking += 1;
        if ((status === 'READY' || status === 'PICKING') && progress.picked > 0 && !progress.complete) pickingInProgress += 1;
        if (progress.complete) {
          pickingCompleted += 1;
          if (status === 'READY' || status === 'PICKING' || detail.orderStatus === 'PROCESSING') {
            readyForPacking += 1;
            if (detail.orderStatus === 'PROCESSING') readyToPack += 1;
          }
        }
        if (status === 'PACKED' || status === 'BOOKED') {
          readyToShipCount += 1;
          documentCandidates.push(detail);
        }
        if (shipment?.kind === 'RESHIP' && !['DELIVERED', 'CANCELLED', 'RETURNED_TO_ORIGIN'].includes(status)) {
          replacementShipments += 1;
        }
        if (shipment?.priorNoticeRequired && !shipment.priorNoticeNumber) {
          priorNoticeRequired += 1;
        }
      }

      let documentsRequired = 0;
      const checked = documentCandidates.slice(0, DOCUMENT_CHECK_CAP);
      for (let start = 0; start < checked.length; start += DETAIL_BATCH) {
        const batch = checked.slice(start, start + DETAIL_BATCH);
        const results = await Promise.all(batch.map((detail) => (
          warehouseService
            .listDocuments(detail.orderId, accessToken, controller.signal)
            .then((documents) => ({ detail, documents }))
            .catch(() => ({ detail, documents: [] }))
        )));
        results.forEach((result) => {
          if (result.documents.length === 0) documentsRequired += 1;
        });
      }

      if (!active) return;
      setStats({
        delivered: byStatus.get('DELIVERED') ?? 0,
        documentsRequired,
        inTransit: byStatus.get('IN_TRANSIT') ?? 0,
        pendingOrders,
        pendingPicking: byStatus.get('PAID') ?? 0,
        pendingTrackingUpdates,
        pickingCompleted,
        pickingInProgress,
        processingOrders: byStatus.get('PROCESSING') ?? 0,
        priorNoticeRequired,
        readyForPacking,
        readyForPicking,
        readyToPack,
        readyToShip: readyToShipCount,
        replacementShipments,
        shipped: byStatus.get('SHIPPED') ?? 0,
        shippedOrders: byStatus.get('SHIPPED') ?? 0,
        totalShipments,
        totalAwaiting: byStatus.get('ALL') ?? 0,
      });
      setLimited(
        queue.limited
        || queue.content.length > DASHBOARD_DETAIL_CAP
        || documentCandidates.length > DOCUMENT_CHECK_CAP,
      );
    })()
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setStats(EMPTY_WAREHOUSE_STATS);
        setError(errorMessage(cause, 'Failed to load warehouse statistics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, refreshKey]);

  return { stats, loading, error, limited };
}

export function useWarehouseShipmentEvents(
  orderId: string | null,
  shipmentId: string | null | undefined,
  refreshKey = 0,
) {
  const { accessToken } = useAuth();
  const [events, setEvents] = useState<ShipmentEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!orderId || !shipmentId || !accessToken) {
      setEvents([]);
      setLoading(false);
      setUnavailable(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setUnavailable(false);

    adminOrdersService
      .getById(orderId, accessToken, controller.signal)
      .then((detail) => {
        if (!active) return;
        const shipments = detail.shipments ?? [];
        const shipment = shipments.find((item) => item.shipmentId === shipmentId);
        setEvents((shipment?.events ?? []) as ShipmentEvent[]);
      })
      .catch(() => {
        if (!active || controller.signal.aborted) return;
        setEvents([]);
        setUnavailable(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, orderId, shipmentId, refreshKey]);

  return { events, loading, unavailable };
}

export function useWarehouseOrderDetail(orderId: string | null, refreshKey = 0) {
  const { accessToken } = useAuth();
  const [order, setOrder] = useState<WarehouseOrder | null>(null);
  const [documents, setDocuments] = useState<OrderDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      setDocuments([]);
      setLoading(false);
      setError('');
      return;
    }
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in again to manage warehouse orders.');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setOrder(null);
    setDocuments([]);
    setLoading(true);
    setError('');
    setDocumentsLoading(true);
    setDocumentsError('');

    warehouseService
      .getOrder(orderId, accessToken, controller.signal)
      .then((response) => {
        if (active) setOrder(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError((cause as { status?: unknown } | null)?.status === 403
          ? 'You don’t have permission to view this warehouse order. Ask an admin if you need access.'
          : errorMessage(cause, 'Failed to load the warehouse order.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    warehouseService
      .listDocuments(orderId, accessToken, controller.signal)
      .then((response) => {
        if (active) setDocuments(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setDocumentsError(errorMessage(cause, 'Shipping documents could not be loaded.'));
      })
      .finally(() => {
        if (active) setDocumentsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, orderId, refreshKey, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return {
    documents,
    documentsError,
    documentsLoading,
    error,
    loading,
    order,
    reload,
    setDocuments,
    setOrder,
  };
}

const SHIPMENT_SCAN_LIMIT = 400;

function shipmentMatches(row: WarehouseShipmentRow, filters: ShipmentFilters): boolean {
  const shipment = row.shipment;
  if (filters.kind && shipment.kind !== filters.kind) return false;
  if (filters.status && shipment.status !== filters.status) return false;

  const search = filters.search.trim().toLowerCase();
  if (!search) return true;
  const haystack = [
    row.orderNumber,
    row.orderId,
    shipment.shipmentId,
    shipment.trackingNumber,
    shipment.carrier,
    shipment.provider,
    row.customerName,
    row.shipToState,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(search);
}

function createEmptyShipmentPage(page: number, size: number): WarehouseShipmentPage {
  return { content: [], limited: false, page, size, totalElements: 0, totalPages: 0 };
}

/**
 * Loads the currently-open parcel for every warehouse order (ORIGINAL or RESHIP /
 * replacement) and paginates the shipments on the client. The backend list
 * endpoint only returns order summaries, so order details are fetched in batches
 * exactly like the dashboard queue.
 */
export function useWarehouseShipments(
  page: number,
  size: number,
  filters: ShipmentFilters,
  refreshKey = 0,
) {
  const { accessToken } = useAuth();
  const [data, setData] = useState<WarehouseShipmentPage>(() => createEmptyShipmentPage(page, size));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setData(createEmptyShipmentPage(page, size));
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    (async () => {
      const queue = await fetchAllPages(undefined, accessToken, controller.signal);
      const lookupCount = Math.min(queue.content.length, SHIPMENT_SCAN_LIMIT);
      const rows = await enrichRows(queue.content.slice(0, lookupCount), accessToken, controller.signal);
      const shipments: WarehouseShipmentRow[] = [];
      for (const row of rows) {
        if (!row.shipment) continue;
        shipments.push({ ...row, shipment: row.shipment });
      }
      const matched = shipments.filter((row) => shipmentMatches(row, filters));
      const totalPages = Math.ceil(matched.length / size);
      const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages - 1);
      const start = safePage * size;
      return {
        content: matched.slice(start, start + size),
        limited: queue.limited || lookupCount < queue.content.length,
        page: safePage,
        size,
        totalElements: matched.length,
        totalPages,
      } satisfies WarehouseShipmentPage;
    })()
      .then((response) => {
        if (active) setData(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setData(createEmptyShipmentPage(page, size));
        setError(errorMessage(cause, 'Failed to load shipments.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, page, size, filters, refreshKey, reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  return { data, loading, error, refresh };
}
