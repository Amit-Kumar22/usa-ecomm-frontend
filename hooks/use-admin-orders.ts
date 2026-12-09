'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import { buildOrderQueryRecord, EMPTY_ORDER_FILTERS, errorMessage } from '../lib/admin-orders';
import type {
  AdminOrder,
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
  setSortField: (field: OrderSortField) => void;
  setSortDirection: (direction: OrderSortDirection) => void;
  toggleSort: (field: OrderSortField) => void;
  page: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  refresh: () => void;
  setStatus: (status: OrderFilterValues['status']) => void;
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

export function useAdminOrders(initialSize = 20): UseAdminOrdersResult {
  const { accessToken } = useAuth();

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
    if (!accessToken) {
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
      sort: [`${sortField},${sortDirection}`],
    });

    adminOrdersService
      .list(query, accessToken, controller.signal)
      .then((response) => {
        if (!active) return;
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(errorMessage(cause, 'Failed to load orders.'));
        setResult(createEmptyResult(size));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, applied, page, size, sortField, sortDirection, reloadKey]);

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

  const setSortField = useCallback((field: OrderSortField) => {
    setSortFieldState(field);
    setPageState(0);
  }, []);

  const setSortDirection = useCallback((direction: OrderSortDirection) => {
    setSortDirectionState(direction);
    setPageState(0);
  }, []);

  const toggleSort = useCallback((field: OrderSortField) => {
    setSortFieldState((currentField) => {
      if (currentField !== field) {
        setSortDirectionState('DESC');
        return field;
      }
      setSortDirectionState((direction) => (direction === 'DESC' ? 'ASC' : 'DESC'));
      return currentField;
    });
    setPageState(0);
  }, []);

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
    setSortField,
    setSortDirection,
    toggleSort,
    page,
    size,
    setPage,
    setSize,
    refresh,
    setStatus,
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
    if (!accessToken) {
      setLoading(false);
      return;
    }

    const request = ++requestId.current;
    let active = true;
    setLoading(true);
    setError('');

    adminOrdersService
      .getById(orderId, accessToken)
      .then((response) => {
        if (active && request === requestId.current) setOrder(response);
      })
      .catch((cause: unknown) => {
        if (active && request === requestId.current) {
          setError(errorMessage(cause, 'Failed to load order details.'));
        }
      })
      .finally(() => {
        if (active && request === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId, accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { order, loading, error, reload, setOrder };
}
