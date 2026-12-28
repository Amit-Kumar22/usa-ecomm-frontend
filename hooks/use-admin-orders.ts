'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import { adminPreorderService } from '../services/admin/admin-preorder.service';
import { publicProductService } from '../services/public/public-product.service';
import { buildOrderQueryRecord, EMPTY_ORDER_FILTERS, errorStatus, orderLoadErrorMessage, preorderStatusesFor } from '../lib/admin-orders';
import type {
  AdminOrder,
  PreorderHold,
  AdminOrderListResponse,
  AdminOrderSummary,
  OrderFilterValues,
  OrderSortDirection,
  OrderSortField,
} from '../types/admin-orders.types';

export interface UseAdminOrdersResult {
  orders: AdminOrderSummary[];
  loading: boolean;
  error: string;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  draft: OrderFilterValues;
  setDraft: (values: OrderFilterValues) => void;
  applied: OrderFilterValues;
  applyFilters: () => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
  sortField: OrderSortField;
  sortDirection: OrderSortDirection;
  setSort: (field: OrderSortField, direction: OrderSortDirection) => void;
  toggleSort: (field: OrderSortField) => void;
  page: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  refresh: () => void;
  setStatus: (status: OrderFilterValues['status']) => void;
  setFlaggedOnly: (flaggedOnly: boolean) => void;
}

const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };

function createEmptyResult(size: number): AdminOrderListResponse {
  return { ...EMPTY_META, size, content: [] };
}

function hasAnyFilter(values: OrderFilterValues): boolean {
  return Boolean(
    values.status
    || values.paymentStatus
    || values.from
    || values.to
    || values.customer.trim()
    || values.orderNumber.trim()
    || values.country.trim()
    || values.state.trim()
    || values.flagged,
  );
}

/**
 * The sort sent to the API: the chosen column, then newest first for columns where rows can
 * share a value, so they keep a stable order across pages.
 */
function buildSort(field: OrderSortField, direction: OrderSortDirection): string[] {
  const sort = [`${field},${direction}`];
  if (field === 'totalMinor' || field === 'updatedAt') sort.push('createdAt,DESC');
  return sort;
}

export function useAdminOrders(initialSize = 20): UseAdminOrdersResult {
  const { accessToken } = useAuth();
  // A refreshed access token is the same session: read it from a ref so the list is not
  // fetched again every time the token rotates.
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const hasToken = Boolean(accessToken);

  const [draft, setDraft] = useState<OrderFilterValues>({ ...EMPTY_ORDER_FILTERS });
  const [applied, setApplied] = useState<OrderFilterValues>({ ...EMPTY_ORDER_FILTERS });
  const [sortField, setSortFieldState] = useState<OrderSortField>('createdAt');
  const [sortDirection, setSortDirectionState] = useState<OrderSortDirection>('DESC');
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(initialSize);
  const [result, setResult] = useState<AdminOrderListResponse>(() => createEmptyResult(initialSize));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!hasToken) {
      setLoading(false);
      setResult(createEmptyResult(size));
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let active = true;

    setLoading(true);
    setError('');

    const query = buildOrderQueryRecord(applied, {
      page,
      size,
      sort: buildSort(sortField, sortDirection),
    });

    adminOrdersService
      .list(query, tokenRef.current, controller.signal)
      .then((response) => {
        if (!active) return;
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(orderLoadErrorMessage(cause, 'list'));
        setResult(createEmptyResult(size));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [hasToken, applied, page, size, sortField, sortDirection, reloadKey]);

  const applyFilters = useCallback(() => {
    setPageState(0);
    setApplied({ ...draft });
  }, [draft]);

  const clearFilters = useCallback(() => {
    setDraft({ ...EMPTY_ORDER_FILTERS });
    setApplied({ ...EMPTY_ORDER_FILTERS });
    setSortFieldState('createdAt');
    setSortDirectionState('DESC');
    setPageState(0);
  }, []);

  const setSort = useCallback((field: OrderSortField, direction: OrderSortDirection) => {
    setSortFieldState(field);
    setSortDirectionState(direction);
    setPageState(0);
  }, []);

  const toggleSort = useCallback((field: OrderSortField) => {
    setSort(field, field === sortField && sortDirection === 'DESC' ? 'ASC' : 'DESC');
  }, [setSort, sortField, sortDirection]);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(0, next));
  }, []);

  const setSize = useCallback((nextSize: number) => {
    setSizeState(nextSize);
    setPageState(0);
  }, []);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  const setStatus = useCallback((status: OrderFilterValues['status']) => {
    const next = { ...draft, status };
    setDraft(next);
    setApplied(next);
    setPageState(0);
  }, [draft]);

  // Applies straight away, on top of the filters already applied; anything still being typed stays a draft.
  const setFlaggedOnly = useCallback((flaggedOnly: boolean) => {
    const flagged = flaggedOnly ? 'true' : '';
    setDraft((current) => ({ ...current, flagged }));
    setApplied((current) => ({ ...current, flagged }));
    setPageState(0);
  }, []);

  const meta = useMemo(
    () => ({
      page: result.page,
      size: result.size,
      totalElements: result.totalElements,
      totalPages: result.totalPages,
    }),
    [result.page, result.size, result.totalElements, result.totalPages],
  );

  return {
    orders: result.content,
    loading,
    error,
    meta,
    draft,
    setDraft,
    applied,
    applyFilters,
    clearFilters,
    hasActiveFilters: hasAnyFilter(applied),
    sortField,
    sortDirection,
    setSort,
    toggleSort,
    page,
    size,
    setPage,
    setSize,
    refresh,
    setStatus,
    setFlaggedOnly,
  };
}

export interface UseAdminOrderDetailResult {
  order: AdminOrder | null;
  loading: boolean;
  error: string;
  reload: () => void;
  setOrder: (order: AdminOrder | null) => void;
}

export function useAdminOrderDetail(orderId: string | null): UseAdminOrderDetailResult {
  const { accessToken } = useAuth();
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const hasToken = Boolean(accessToken);
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      setError('');
      setLoading(false);
      return;
    }
    if (!hasToken) {
      setLoading(false);
      return;
    }

    const request = ++requestId.current;
    let active = true;
    setLoading(true);
    setError('');

    adminOrdersService
      .getById(orderId, tokenRef.current)
      .then((response) => {
        if (active && request === requestId.current) setOrder(response);
      })
      .catch((cause: unknown) => {
        if (active && request === requestId.current) {
          // A missing or forbidden order must not keep showing the previous one.
          const status = errorStatus(cause);
          if (status === 404 || status === 403) setOrder(null);
          setError(orderLoadErrorMessage(cause, 'detail'));
        }
      })
      .finally(() => {
        if (active && request === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId, hasToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { order, loading, error, reload, setOrder };
}

export interface AdminOrderItemExtras {
  /** Pre-order hold by variantId, for this order only. */
  preorders: Record<string, PreorderHold>;
  /** Product image by productId (the order item itself has none). */
  images: Record<string, string>;
}

/**
 * Pre-order holds and product images for an order's lines. Holds come from
 * GET /api/v1/admin/preorders/orders (no order filter, so the lists are matched by orderId),
 * looked up only while the order's status allows a waiting hold. Either lookup failing
 * (e.g. 403 for a role without pre-order access) just leaves the lines without that extra.
 */
export function useAdminOrderItemExtras(order: AdminOrder | null): AdminOrderItemExtras {
  const { accessToken } = useAuth();
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const hasToken = Boolean(accessToken);
  const [preorders, setPreorders] = useState<Record<string, PreorderHold>>({});
  const [images, setImages] = useState<Record<string, string>>({});

  const orderId = order?.order?.publicId ?? '';
  const orderStatus = order?.order?.status ?? '';
  const items = order?.order?.items;
  const productKey = useMemo(
    () => Array.from(new Set((items ?? []).map((item) => item.productId).filter((id): id is string => Boolean(id)))).sort().join('|'),
    [items],
  );

  useEffect(() => {
    const statuses = preorderStatusesFor(orderStatus);
    if (!hasToken || !orderId || statuses.length === 0) {
      setPreorders({});
      return;
    }
    const controller = new AbortController();
    let active = true;
    Promise.all(statuses.map((status) => adminPreorderService
      .listOrders(status, tokenRef.current, controller.signal)
      .catch(() => [] as PreorderHold[])))
      .then((lists) => {
        if (!active) return;
        const next: Record<string, PreorderHold> = {};
        for (const hold of lists.flat()) {
          if (hold.orderId === orderId && hold.variantId) next[hold.variantId] = hold;
        }
        setPreorders(next);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [hasToken, orderId, orderStatus]);

  useEffect(() => {
    if (!productKey) {
      setImages({});
      return;
    }
    const wanted = new Set(productKey.split('|'));
    let active = true;
    // Same source as the customer's order page: one public catalog page, matched by productId.
    publicProductService.list({ page: 0, size: 100 })
      .then(({ content }) => {
        if (!active) return;
        const next: Record<string, string> = {};
        for (const product of content ?? []) {
          if (wanted.has(product.publicId) && product.imageUrl) next[product.publicId] = product.imageUrl;
        }
        setImages(next);
      })
      .catch(() => {
        if (active) setImages({});
      });
    return () => {
      active = false;
    };
  }, [productKey]);

  return { preorders, images };
}
