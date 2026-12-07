'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminUserService } from '../services/admin/admin-user.service';
import { EMPTY_USER_FILTERS, errorMessage } from '../lib/admin-users';
import type {
  AdminUser,
  AdminUserSortField,
  AdminUserStatus,
  UserFilterValues,
  UserSortDirection,
  UserSummaryCounts,
} from '../types/admin-user.types';

export interface UseAdminUsersResult {
  users: AdminUser[];
  loading: boolean;
  error: string;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  draft: UserFilterValues;
  setDraft: (values: UserFilterValues) => void;
  applied: UserFilterValues;
  applyFilters: () => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
  sortField: AdminUserSortField;
  sortDirection: UserSortDirection;
  setSortField: (field: AdminUserSortField) => void;
  setSortDirection: (direction: UserSortDirection) => void;
  toggleSort: (field: AdminUserSortField) => void;
  page: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  refresh: () => void;
}

const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };
const EMPTY_SUMMARY: UserSummaryCounts = { total: 0, active: 0, pending: 0, blocked: 0 };

function emptyPage(size: number) {
  return { ...EMPTY_META, size, content: [] as AdminUser[] };
}

function hasAnyFilter(values: UserFilterValues): boolean {
  return Boolean(values.q.trim() || values.status || values.role);
}

export function useAdminUsers(initialSize = 20): UseAdminUsersResult {
  const { accessToken } = useAuth();

  const [draft, setDraftState] = useState<UserFilterValues>({ ...EMPTY_USER_FILTERS });
  const [applied, setApplied] = useState<UserFilterValues>({ ...EMPTY_USER_FILTERS });
  const [sortField, setSortFieldState] = useState<AdminUserSortField>('createdAt');
  const [sortDirection, setSortDirectionState] = useState<UserSortDirection>('DESC');
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(initialSize);
  const [result, setResult] = useState(() => emptyPage(initialSize));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const setDraft = useCallback((values: UserFilterValues) => {
    setDraftState(values);
  }, []);

  useEffect(() => {
    const draftQuery = draft.q.trim();
    const appliedQuery = applied.q.trim();
    if (draftQuery === appliedQuery) return;

    const timer = window.setTimeout(() => {
      setApplied((current) => (
        current.q.trim() === draftQuery ? current : { ...current, q: draftQuery }
      ));
      setPageState(0);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [draft.q, applied.q]);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setResult(emptyPage(size));
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let active = true;

    setLoading(true);
    setError('');

    adminUserService
      .list(
        {
          q: applied.q,
          status: applied.status,
          role: applied.role,
          page,
          size,
          sort: [`${sortField},${sortDirection}`],
        },
        accessToken,
        controller.signal,
      )
      .then((response) => {
        if (!active) return;
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(errorMessage(cause, 'Failed to load users.'));
        setResult(emptyPage(size));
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
    setApplied({
      q: draft.q.trim(),
      status: draft.status,
      role: draft.role,
    });
  }, [draft]);

  const clearFilters = useCallback(() => {
    setDraftState({ ...EMPTY_USER_FILTERS });
    setApplied({ ...EMPTY_USER_FILTERS });
    setSortFieldState('createdAt');
    setSortDirectionState('DESC');
    setPageState(0);
  }, []);

  const setSortField = useCallback((field: AdminUserSortField) => {
    setSortFieldState(field);
    setPageState(0);
  }, []);

  const setSortDirection = useCallback((direction: UserSortDirection) => {
    setSortDirectionState(direction);
    setPageState(0);
  }, []);

  const toggleSort = useCallback((field: AdminUserSortField) => {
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
    users: result.content,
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

export interface UseAdminUserSummaryResult {
  summary: UserSummaryCounts;
  loading: boolean;
  refresh: () => void;
}

export function useAdminUserSummary(): UseAdminUserSummaryResult {
  const { accessToken } = useAuth();
  const [summary, setSummary] = useState<UserSummaryCounts>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);

    const base = { page: 0, size: 1, sort: ['createdAt,DESC'] };
    const count = (status?: AdminUserStatus) =>
      adminUserService.list(
        { ...base, status: status ?? '' },
        accessToken,
        controller.signal,
      );

    Promise.all([
      count(),
      count('ACTIVE'),
      count('PENDING_VERIFICATION'),
      count('BLOCKED'),
    ])
      .then(([total, active, pending, blocked]) => {
        if (!active) return;
        setSummary({
          total: total.totalElements,
          active: active.totalElements,
          pending: pending.totalElements,
          blocked: blocked.totalElements,
        });
      })
      .catch(() => {
        /* Summary cards are non-critical; keep the last known counts. */
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  return { summary, loading, refresh };
}

export interface UseAdminUserDetailResult {
  user: AdminUser | null;
  loading: boolean;
  error: string;
  reload: () => void;
  setUser: (user: AdminUser | null) => void;
}

export function useAdminUserDetail(
  userId: string | null,
  refreshKey = 0,
): UseAdminUserDetailResult {
  const { accessToken } = useAuth();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!userId) {
      setUser(null);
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
    const controller = new AbortController();
    setLoading(true);
    setError('');

    adminUserService
      .getById(userId, accessToken, controller.signal)
      .then((response) => {
        if (active && request === requestId.current) setUser(response);
      })
      .catch((cause: unknown) => {
        if (active && request === requestId.current && !controller.signal.aborted) {
          setError(errorMessage(cause, 'Failed to load user details.'));
        }
      })
      .finally(() => {
        if (active && request === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [userId, accessToken, reloadKey, refreshKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { user, loading, error, reload, setUser };
}
