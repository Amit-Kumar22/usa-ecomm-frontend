'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminPurchaseOrderService } from '../services/admin/admin-purchase-order.service';
import {
  EMPTY_PURCHASE_ORDER_FILTERS,
  apiErrorMessage,
} from '../lib/procurement';
import type {
  PurchaseOrder,
  PurchaseOrderFilterValues,
  PurchaseOrderPage,
  PurchaseOrderSortField,
  SortDirection,
} from '../types/procurement.types';

const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };

function createEmptyPage(size: number): PurchaseOrderPage {
  return { ...EMPTY_META, size, content: [] };
}

function hasAnyFilter(values: PurchaseOrderFilterValues): boolean {
  return Boolean(values.status || values.supplierId || values.q.trim());
}

export interface UseAdminPurchaseOrdersResult {
  orders: PurchaseOrder[];
  loading: boolean;
  error: string;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  draft: PurchaseOrderFilterValues;
  setDraft: (values: PurchaseOrderFilterValues) => void;
  applied: PurchaseOrderFilterValues;
  applyFilters: () => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
  sortField: PurchaseOrderSortField;
  sortDirection: SortDirection;
  setSortField: (field: PurchaseOrderSortField) => void;
  setSortDirection: (direction: SortDirection) => void;
  toggleSort: (field: PurchaseOrderSortField) => void;
  page: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  refresh: () => void;
}

export function useAdminPurchaseOrders(initialSize = 20): UseAdminPurchaseOrdersResult {
  const { accessToken } = useAuth();

  const [draft, setDraft] = useState<PurchaseOrderFilterValues>({ ...EMPTY_PURCHASE_ORDER_FILTERS });
  const [applied, setApplied] = useState<PurchaseOrderFilterValues>({ ...EMPTY_PURCHASE_ORDER_FILTERS });
  const [sortField, setSortFieldState] = useState<PurchaseOrderSortField>('createdAt');
  const [sortDirection, setSortDirectionState] = useState<SortDirection>('DESC');
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(initialSize);
  const [result, setResult] = useState<PurchaseOrderPage>(() => createEmptyPage(initialSize));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setResult(createEmptyPage(size));
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let active = true;

    setLoading(true);
    setError('');

    adminPurchaseOrderService
      .list(
        {
          status: applied.status,
          supplierId: applied.supplierId,
          q: applied.q,
          page,
          size,
          sort: [`${sortField},${sortDirection}`],
        },
        accessToken,
        controller.signal,
      )
      .then((response) => {
        if (!active) return;
        // This page no longer exists: go to the last one.
        if (response.totalPages > 0 && page >= response.totalPages) setPageState(response.totalPages - 1);
        else setResult(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(apiErrorMessage(cause, 'Failed to load purchase orders.'));
        setResult(createEmptyPage(size));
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
    setDraft({ ...EMPTY_PURCHASE_ORDER_FILTERS });
    setApplied({ ...EMPTY_PURCHASE_ORDER_FILTERS });
    setSortFieldState('createdAt');
    setSortDirectionState('DESC');
    setPageState(0);
  }, []);

  const setSortField = useCallback((field: PurchaseOrderSortField) => {
    setSortFieldState(field);
    setPageState(0);
  }, []);

  const setSortDirection = useCallback((direction: SortDirection) => {
    setSortDirectionState(direction);
    setPageState(0);
  }, []);

  const toggleSort = useCallback((field: PurchaseOrderSortField) => {
    if (sortField === field) {
      setSortDirectionState((direction) => (direction === 'DESC' ? 'ASC' : 'DESC'));
    } else {
      setSortFieldState(field);
      setSortDirectionState('DESC');
    }
    setPageState(0);
  }, [sortField]);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(0, next));
  }, []);

  const setSize = useCallback((nextSize: number) => {
    setSizeState(nextSize);
    setPageState(0);
  }, []);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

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
  };
}

export interface UsePurchaseOrderDetailResult {
  order: PurchaseOrder | null;
  loading: boolean;
  error: string;
  reload: () => void;
  setOrder: (order: PurchaseOrder | null) => void;
}

export function usePurchaseOrderDetail(purchaseOrderId: string | null): UsePurchaseOrderDetailResult {
  const { accessToken } = useAuth();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!purchaseOrderId) {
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

    adminPurchaseOrderService
      .get(purchaseOrderId, accessToken)
      .then((response) => {
        if (active && request === requestId.current) setOrder(response);
      })
      .catch((cause: unknown) => {
        if (active && request === requestId.current) {
          setError(apiErrorMessage(cause, 'Failed to load purchase order details.'));
        }
      })
      .finally(() => {
        if (active && request === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [purchaseOrderId, accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { order, loading, error, reload, setOrder };
}
