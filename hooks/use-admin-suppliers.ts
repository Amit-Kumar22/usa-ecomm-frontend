'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminSupplierService } from '../services/admin/admin-supplier.service';
import { EMPTY_SUPPLIER_FILTERS, apiErrorMessage } from '../lib/procurement';
import type {
  SortDirection,
  Supplier,
  SupplierFilterValues,
  SupplierPage,
  SupplierSortField,
} from '../types/procurement.types';

const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };

function createEmptyPage(size: number): SupplierPage {
  return { ...EMPTY_META, size, content: [] };
}

function hasAnyFilter(values: SupplierFilterValues): boolean {
  return Boolean(values.q.trim() || values.active);
}

export interface UseAdminSuppliersResult {
  suppliers: Supplier[];
  loading: boolean;
  error: string;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  draft: SupplierFilterValues;
  setDraft: (values: SupplierFilterValues) => void;
  applied: SupplierFilterValues;
  applyFilters: () => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
  sortField: SupplierSortField;
  sortDirection: SortDirection;
  setSortField: (field: SupplierSortField) => void;
  setSortDirection: (direction: SortDirection) => void;
  toggleSort: (field: SupplierSortField) => void;
  page: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  refresh: () => void;
}

export function useAdminSuppliers(initialSize = 20): UseAdminSuppliersResult {
  const { accessToken } = useAuth();

  const [draft, setDraft] = useState<SupplierFilterValues>({ ...EMPTY_SUPPLIER_FILTERS });
  const [applied, setApplied] = useState<SupplierFilterValues>({ ...EMPTY_SUPPLIER_FILTERS });
  const [sortField, setSortFieldState] = useState<SupplierSortField>('name');
  const [sortDirection, setSortDirectionState] = useState<SortDirection>('ASC');
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(initialSize);
  const [result, setResult] = useState<SupplierPage>(() => createEmptyPage(initialSize));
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

    const activeFilter = applied.active === '' ? '' : applied.active === 'true';

    adminSupplierService
      .list(
        {
          q: applied.q,
          active: activeFilter,
          page,
          size,
          sort: `${sortField},${sortDirection}`,
        },
        accessToken,
        controller.signal,
      )
      .then((response) => {
        if (active) setResult(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(apiErrorMessage(cause, 'Failed to load suppliers.'));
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
    setDraft({ ...EMPTY_SUPPLIER_FILTERS });
    setApplied({ ...EMPTY_SUPPLIER_FILTERS });
    setSortFieldState('name');
    setSortDirectionState('ASC');
    setPageState(0);
  }, []);

  const setSortField = useCallback((field: SupplierSortField) => {
    setSortFieldState(field);
    setPageState(0);
  }, []);

  const setSortDirection = useCallback((direction: SortDirection) => {
    setSortDirectionState(direction);
    setPageState(0);
  }, []);

  const toggleSort = useCallback((field: SupplierSortField) => {
    if (sortField === field) {
      setSortDirectionState((direction) => (direction === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortFieldState(field);
      setSortDirectionState('ASC');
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
    suppliers: result.content,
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

export interface UseAdminSupplierDetailResult {
  supplier: Supplier | null;
  loading: boolean;
  error: string;
  reload: () => void;
  setSupplier: (supplier: Supplier | null) => void;
}

export function useAdminSupplierDetail(supplierId: string | null): UseAdminSupplierDetailResult {
  const { accessToken } = useAuth();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!supplierId) {
      setSupplier(null);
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

    adminSupplierService
      .get(supplierId, accessToken)
      .then((response) => {
        if (active && request === requestId.current) setSupplier(response);
      })
      .catch((cause: unknown) => {
        if (active && request === requestId.current) {
          setError(apiErrorMessage(cause, 'Failed to load supplier details.'));
        }
      })
      .finally(() => {
        if (active && request === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [supplierId, accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { supplier, loading, error, reload, setSupplier };
}

export interface SupplierOption {
  value: string;
  label: string;
}

/** Loads a lightweight supplier directory used by purchase-order filters. */
export function useSupplierOptions(): { options: SupplierOption[]; loading: boolean } {
  const { accessToken } = useAuth();
  const [options, setOptions] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    adminSupplierService
      .list({ page: 0, size: 200, sort: 'name,ASC' }, accessToken)
      .then((page) => {
        if (!active) return;
        setOptions(
          page.content.map((supplier) => ({
            value: supplier.publicId,
            label: supplier.code ? `${supplier.name} (${supplier.code})` : supplier.name,
          })),
        );
      })
      .catch(() => {
        /* Filter options are non-critical; the page still works without them. */
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  return { options, loading };
}
