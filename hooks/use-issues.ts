'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminIssueErrorMessage, errorMessage } from '../lib/issues';
import { adminIssueService } from '../services/admin/admin-issue.service';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import { adminPaymentService } from '../services/admin/admin-payment.service';
import { remainingRefundableMinor } from '../lib/payments';
import type {
  AdminIssue,
  IssueFilterValues,
  IssuePage,
  IssueStatus,
  IssueType,
} from '../types/issue.types';

const SCAN_PAGE_SIZE = 100;
const MAX_SCAN_PAGES = 50;
const CUSTOMER_LOOKUP_BATCH = 6;
const ORDER_SEARCH_MAX_PAGES = 20;

function hasActiveFilters(filters?: IssueFilterValues): boolean {
  if (!filters) return false;
  return Boolean(filters.search.trim() || filters.type || filters.from || filters.to);
}

function searchStart(value: string): number | null {
  if (!value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function searchEnd(value: string): number | null {
  if (!value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T23:59:59.999` : value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function issueMatches(
  issue: AdminIssue,
  filters: IssueFilterValues,
  matchedOrderKeys: Set<string>,
): boolean {
  const report = issue.issue;
  if (filters.type && report.type !== (filters.type as IssueType)) return false;

  const from = searchStart(filters.from);
  const to = searchEnd(filters.to);
  if (from !== null || to !== null) {
    const created = new Date(report.createdAt).getTime();
    if (Number.isNaN(created)) return false;
    if (from !== null && created < from) return false;
    if (to !== null && created > to) return false;
  }

  const search = filters.search.trim().toLowerCase();
  if (!search) return true;

  if (matchedOrderKeys.has(issue.orderId) || matchedOrderKeys.has(issue.orderNumber)) {
    return true;
  }

  const haystack = [
    issue.orderId,
    issue.orderNumber,
    issue.customerId,
    issue.customerName,
    issue.customerEmail,
    report.publicId,
    report.description,
    ...report.items.flatMap((item) => [
      item.productName,
      item.variantName,
      item.sku,
      item.variantId,
    ]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(search);
}

function mergeCustomer(issue: AdminIssue, order: any): AdminIssue {
  return {
    ...issue,
    customerId: issue.customerId ?? (order?.customerId == null ? null : String(order.customerId)),
    customerEmail: issue.customerEmail ?? order?.customerEmail ?? null,
    customerName: issue.customerName ?? order?.customerName ?? null,
  };
}

async function enrichCustomers(
  issues: AdminIssue[],
  token: string,
  signal: AbortSignal,
): Promise<AdminIssue[]> {
  const orderIds = Array.from(new Set(issues.map((issue) => issue.orderId).filter(Boolean)));
  const orders = new Map<string, any>();

  for (let start = 0; start < orderIds.length; start += CUSTOMER_LOOKUP_BATCH) {
    const batch = orderIds.slice(start, start + CUSTOMER_LOOKUP_BATCH);
    const results = await Promise.all(batch.map((orderId) => (
      adminOrdersService
        .getById(orderId, token, signal)
        .then((order) => [orderId, order] as const)
        .catch(() => [orderId, null] as const)
    )));
    for (const [orderId, order] of results) {
      if (order) orders.set(orderId, order);
    }
  }

  return issues.map((issue) => (orders.has(issue.orderId) ? mergeCustomer(issue, orders.get(issue.orderId)) : issue));
}

async function loadAllMatchingIssues(
  status: IssueStatus | null,
  token: string,
  signal: AbortSignal,
): Promise<{ content: AdminIssue[]; limited: boolean }> {
  const first = await adminIssueService.getIssues(
    { status: status ?? undefined, page: 0, size: SCAN_PAGE_SIZE },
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
    const pages = await Promise.all(pageNumbers.map((pageNumber) => (
      adminIssueService.getIssues(
        { status: status ?? undefined, page: pageNumber, size: SCAN_PAGE_SIZE },
        token,
        signal,
      )
    )));
    pages.forEach((page) => content.push(...page.content));
  }

  return { content, limited: first.totalPages > MAX_SCAN_PAGES };
}

async function matchingOrderKeys(
  search: string,
  token: string,
  signal: AbortSignal,
): Promise<Set<string>> {
  const keys = new Set<string>();
  const term = search.trim();
  if (!term) return keys;

  try {
    const first = await adminOrdersService.list(
      { customer: term, page: 0, size: SCAN_PAGE_SIZE },
      token,
      signal,
    );
    const pageCount = Math.min(first.totalPages, ORDER_SEARCH_MAX_PAGES);
    const pages = [first];

    for (let start = 1; start < pageCount; start += 5) {
      const pageNumbers = Array.from(
        { length: Math.min(5, pageCount - start) },
        (_, index) => start + index,
      );
      const batch = await Promise.all(pageNumbers.map((pageNumber) => (
        adminOrdersService.list(
          { customer: term, page: pageNumber, size: SCAN_PAGE_SIZE },
          token,
          signal,
        )
      )));
      pages.push(...batch);
    }

    pages.forEach((page) => page.content.forEach((order) => {
      if (order.publicId) keys.add(order.publicId);
      if (order.orderNumber) keys.add(order.orderNumber);
    }));
  } catch {
    return keys;
  }

  return keys;
}

export const EMPTY_ISSUE_PAGE: IssuePage = {
  content: [],
  page: 0,
  size: 20,
  totalElements: 0,
  totalPages: 0,
};

export interface IssueSummaryCounts {
  total: number;
  open: number;
  pending: number;
  approved: number;
  refundApproved: number;
  reshipApproved: number;
  exchangeApproved: number;
  rejected: number;
  resolved: number;
}

export const EMPTY_ISSUE_SUMMARY: IssueSummaryCounts = {
  total: 0,
  open: 0,
  pending: 0,
  approved: 0,
  refundApproved: 0,
  reshipApproved: 0,
  exchangeApproved: 0,
  rejected: 0,
  resolved: 0,
};

export function useIssues(
  status: IssueStatus | null,
  page: number,
  size: number,
  refreshKey = 0,
  filters?: IssueFilterValues,
) {
  const { accessToken } = useAuth();
  const [data, setData] = useState<IssuePage>({ ...EMPTY_ISSUE_PAGE, page, size });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [limited, setLimited] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setData({ ...EMPTY_ISSUE_PAGE, page, size });
      setLoading(false);
      setError('');
      setLimited(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setLimited(false);

    const filtered = hasActiveFilters(filters);
    const request = filtered
      ? (async () => {
        const all = await loadAllMatchingIssues(status, accessToken, controller.signal);
        const orderKeys = filters?.search.trim()
          ? await matchingOrderKeys(filters.search, accessToken, controller.signal)
          : new Set<string>();
        const matches = all.content.filter((issue) => issueMatches(issue, filters as IssueFilterValues, orderKeys));
        const totalPages = Math.ceil(matches.length / size);
        const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages - 1);
        const start = safePage * size;
        const content = await enrichCustomers(
          matches.slice(start, start + size),
          accessToken,
          controller.signal,
        );
        if (active) setLimited(all.limited);
        return {
          content,
          page: safePage,
          size,
          totalElements: matches.length,
          totalPages,
        } satisfies IssuePage;
      })()
      : adminIssueService
        .getIssues({ status: status ?? undefined, page, size }, accessToken, controller.signal)
        .then(async (response) => ({
          ...response,
          content: await enrichCustomers(response.content, accessToken, controller.signal),
        }));

    request
      .then((response) => {
        if (active) setData(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setData({ ...EMPTY_ISSUE_PAGE, page, size });
        setError(adminIssueErrorMessage(cause, 'Failed to load issue reports.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, status, page, size, refreshKey, filters]);

  return { data, loading, error, limited };
}

export function useIssueSummary(refreshKey = 0) {
  const { accessToken } = useAuth();
  const [summary, setSummary] = useState<IssueSummaryCounts>(EMPTY_ISSUE_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) {
      setSummary(EMPTY_ISSUE_SUMMARY);
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    const requests: Array<IssueStatus | undefined> = [
      undefined,
      'OPEN',
      'REFUND_APPROVED',
      'RESHIP_APPROVED',
      'EXCHANGE_APPROVED',
      'REJECTED',
    ];

    Promise.all(
      requests.map((status) => adminIssueService.getIssues(
        { status, page: 0, size: 1 },
        accessToken,
        controller.signal,
      )),
    )
      .then(([all, open, refund, reship, exchange, rejected]) => {
        if (!active) return;
        const approved = refund.totalElements + reship.totalElements + exchange.totalElements;
        setSummary({
          total: all.totalElements,
          open: open.totalElements,
          pending: open.totalElements,
          approved,
          refundApproved: refund.totalElements,
          reshipApproved: reship.totalElements,
          exchangeApproved: exchange.totalElements,
          rejected: rejected.totalElements,
          resolved: approved + rejected.totalElements,
        });
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(adminIssueErrorMessage(cause, 'Summary counts are unavailable.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, refreshKey]);

  return { summary, loading, error };
}

export function useIssueDetail(issueId: string | null, refreshKey = 0) {
  const { accessToken } = useAuth();
  const [issue, setIssue] = useState<AdminIssue | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!issueId) {
      setIssue(null);
      setLoading(false);
      setError('');
      return;
    }
    if (!accessToken) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setIssue((current) => (current?.issue?.publicId === issueId ? current : null));
    setLoading(true);
    setError('');

    adminIssueService
      .getIssueById(issueId, accessToken, controller.signal)
      .then((response) => {
        if (active) setIssue(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(adminIssueErrorMessage(cause, 'Failed to load issue details.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [issueId, accessToken, refreshKey, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { issue, loading, error, reload };
}

export interface IssuePhotoState {
  status: 'loading' | 'ready' | 'error';
  url?: string;
  error?: string;
}

export function useIssuePhotos(
  issueId: string | null | undefined,
  photoIds: string[] | null | undefined,
) {
  const { accessToken } = useAuth();
  const [photos, setPhotos] = useState<Record<string, IssuePhotoState>>({});
  const [reloadKey, setReloadKey] = useState(0);

  const photoKey = (photoIds ?? []).join('|');
  const ids = useMemo(
    () => Array.from(new Set((photoIds ?? []).filter(Boolean))),
    [photoKey],
  );

  useEffect(() => {
    if (!issueId || ids.length === 0) {
      setPhotos({});
      return;
    }

    if (!accessToken) {
      setPhotos(Object.fromEntries(ids.map((id) => [
        id,
        { status: 'error' as const, error: 'Please sign in again to load this photo.' },
      ])));
      return;
    }

    const controller = new AbortController();
    let active = true;
    const objectUrls: string[] = [];

    setPhotos(Object.fromEntries(ids.map((id) => [id, { status: 'loading' as const }])));

    ids.forEach((id) => {
      adminIssueService
        .getIssuePhoto(issueId, id, accessToken, controller.signal)
        .then((blob) => {
          if (!active) return;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          setPhotos((current) => ({
            ...current,
            [id]: { status: 'ready', url },
          }));
        })
        .catch((cause: unknown) => {
          if (!active || controller.signal.aborted) return;
          setPhotos((current) => ({
            ...current,
            [id]: {
              status: 'error',
              error: errorMessage(cause, 'This photo is unavailable.'),
            },
          }));
        });
    });

    return () => {
      active = false;
      controller.abort();
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [issueId, ids, accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { photos, reload };
}

export interface IssueRefundableState {
  loading: boolean;
  /** Amount still refundable on the order, in minor units; null when the payments API did not provide it. */
  remainingMinor: number | null;
  currency: string;
  /** A refund is still waiting for PayPal, so the balance may drop further. */
  pendingRefund: boolean;
}

const REFUNDABLE_PAYMENT_STATUSES = new Set(['CAPTURED', 'PARTIALLY_REFUNDED']);

/**
 * Refundable balance of the issue's order, from GET /api/v1/admin/payments.
 * Roles that cannot read payments (or a failed lookup) leave it unknown; the
 * refund endpoint still enforces the limit (REFUND_LIMIT_EXCEEDED).
 */
export function useIssueRefundable(issue: AdminIssue | null): IssueRefundableState {
  const { accessToken } = useAuth();
  const orderId = issue?.orderId ?? '';
  const orderNumber = issue?.orderNumber ?? '';
  const [state, setState] = useState<IssueRefundableState>({
    loading: false,
    remainingMinor: null,
    currency: 'USD',
    pendingRefund: false,
  });

  useEffect(() => {
    if (!accessToken || !orderNumber) {
      setState({ loading: false, remainingMinor: null, currency: 'USD', pendingRefund: false });
      return;
    }
    let active = true;
    setState((current) => ({ ...current, loading: true, remainingMinor: null, pendingRefund: false }));

    adminPaymentService
      .search({ orderNumber, page: 0, size: 50 }, accessToken)
      .then((response) => {
        if (!active) return;
        const payments = (response?.content ?? []).filter((payment) => (
          (orderId && payment.orderId === orderId) || payment.orderNumber === orderNumber
        ));
        if (payments.length === 0) {
          setState({ loading: false, remainingMinor: null, currency: 'USD', pendingRefund: false });
          return;
        }
        const remainingMinor = payments
          .filter((payment) => REFUNDABLE_PAYMENT_STATUSES.has(String(payment.status ?? '')))
          .reduce((total, payment) => total + remainingRefundableMinor(payment), 0);
        const currency = payments.find((payment) => payment.capturedAmount?.currency || payment.amount?.currency);
        setState({
          loading: false,
          remainingMinor,
          currency: currency?.capturedAmount?.currency || currency?.amount?.currency || 'USD',
          pendingRefund: payments.some((payment) => (payment.refunds ?? []).some((refund) => refund.status === 'PENDING')),
        });
      })
      .catch(() => {
        if (active) setState({ loading: false, remainingMinor: null, currency: 'USD', pendingRefund: false });
      });

    return () => {
      active = false;
    };
  }, [accessToken, orderId, orderNumber]);

  return state;
}
