'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LogIn, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminNotificationService } from '../../../services/admin/admin-notification.service';
import type {
  AdminNotification,
  AdminNotificationQuery,
  NotificationChannel,
  NotificationStatus,
  NotificationTemplate,
} from '../../../types/admin-notification.types';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_STATUSES,
  NOTIFICATION_TEMPLATES,
  canRetryNotifications,
  humanizeEnum,
  notificationErrorMessage,
} from '../../../lib/admin-notifications';
import NotificationTable from './NotificationTable';
import NotificationDetailsDrawer from './NotificationDetailsDrawer';

interface Filters {
  status: NotificationStatus | '';
  channel: NotificationChannel | '';
  template: NotificationTemplate | '';
  userId: string;
}

interface Toast {
  type: 'success' | 'error';
  message: string;
}

interface Summary {
  total: number;
  SENT: number;
  PENDING: number;
  FAILED: number;
  SKIPPED: number;
}

const EMPTY_FILTERS: Filters = { status: '', channel: '', template: '', userId: '' };
const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };
const SUMMARY_STATUSES = ['SENT', 'PENDING', 'FAILED', 'SKIPPED'] as const;

export default function NotificationsManager() {
  const { accessToken, user, logout } = useAuth();
  const canRetry = canRetryNotifications(user?.role);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [userIdDraft, setUserIdDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [reloadKey, setReloadKey] = useState(0);

  const [rows, setRows] = useState<AdminNotification[]>([]);
  const [meta, setMeta] = useState(EMPTY_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);

  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [selected, setSelected] = useState<AdminNotification | null>(null);
  const [confirmOnOpen, setConfirmOnOpen] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  /** Blocks a second retry request from a fast double click before state re-renders. */
  const retryingRef = useRef(false);

  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: Toast['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  /* ---------- Listing: refetches on filters, page, size and refresh ---------- */
  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const query: AdminNotificationQuery = {
      status: filters.status || undefined,
      channel: filters.channel || undefined,
      template: filters.template || undefined,
      userId: filters.userId || undefined,
      page,
      size,
    };

    adminNotificationService
      .list(query, accessToken, controller.signal)
      .then((res) => {
        const content = Array.isArray(res?.content) ? res.content : [];
        const totalPages = res?.totalPages ?? 0;
        // A refresh can shrink the result set; step back to the last real page.
        if (page > 0 && content.length === 0 && totalPages > 0 && page >= totalPages) {
          setPage(totalPages - 1);
          return;
        }
        setRows(content);
        setMeta({
          page: typeof res?.page === 'number' ? res.page : page,
          size: typeof res?.size === 'number' ? res.size : size,
          totalElements: res?.totalElements ?? content.length,
          totalPages,
        });
        setSelected((prev) => (prev ? content.find((n) => n.id === prev.id) ?? prev : prev));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const status = (err as { status?: number })?.status;
        const message = notificationErrorMessage(err);
        setRows([]);
        setMeta({ ...EMPTY_META, page, size });
        setError({ message, status });
        showToast('error', message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [accessToken, filters, page, size, reloadKey, showToast]);

  /* ---------- Summary: exact totals from totalElements (size=1 per status).
     Uses the channel / template / user filters, not status or paging, so it
     refetches only when those change or on refresh. ---------- */
  const summaryKey = `${filters.channel}|${filters.template}|${filters.userId}`;
  useEffect(() => {
    if (!accessToken) {
      setSummaryLoading(false);
      return;
    }
    const controller = new AbortController();
    const [channel, template, userId] = summaryKey.split('|');
    const base: AdminNotificationQuery = {
      channel: (channel || undefined) as NotificationChannel | undefined,
      template: (template || undefined) as NotificationTemplate | undefined,
      userId: userId || undefined,
      page: 0,
      size: 1,
    };
    setSummaryLoading(true);
    Promise.all([
      adminNotificationService.list(base, accessToken, controller.signal),
      ...SUMMARY_STATUSES.map((status) => adminNotificationService.list({ ...base, status }, accessToken, controller.signal)),
    ])
      .then(([all, sent, pending, failed, skipped]) => {
        setSummary({
          total: all?.totalElements ?? 0,
          SENT: sent?.totalElements ?? 0,
          PENDING: pending?.totalElements ?? 0,
          FAILED: failed?.totalElements ?? 0,
          SKIPPED: skipped?.totalElements ?? 0,
        });
      })
      .catch(() => {
        // The listing reports the error; cards show "—" rather than wrong numbers.
        if (!controller.signal.aborted) setSummary(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSummaryLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, summaryKey, reloadKey]);

  /* ---------- Filters ---------- */
  // Changing a filter returns to the first page; re-selecting the same value does nothing.
  const updateFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    if (filters[key] === value) return;
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(0);
  };

  const applyUserId = () => updateFilter('userId', userIdDraft.trim());

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setUserIdDraft('');
    setSearch('');
    setPage(0);
  };

  const hasFilters = Boolean(filters.status || filters.channel || filters.template || filters.userId || search);
  const scopedSummary = Boolean(filters.channel || filters.template || filters.userId);

  /* ---------- Client-side search (the API has no search parameter) ---------- */
  const term = search.trim().toLowerCase();
  const visibleRows = useMemo(() => {
    if (!term) return rows;
    return rows.filter((n) => [n.id, n.recipient, n.subject, n.userId]
      .some((v) => typeof v === 'string' && v.toLowerCase().includes(term)));
  }, [rows, term]);

  /* ---------- Retry (ADMIN / SUPER_ADMIN, FAILED + retryable only) ---------- */
  const retry = async (n: AdminNotification) => {
    if (!accessToken || retryingId || retryingRef.current) return;
    retryingRef.current = true;
    setRetryingId(n.id);
    try {
      const updated = await adminNotificationService.retry(n.id, accessToken);
      // Show exactly what the server returned; the list reload below brings the rest.
      if (updated && updated.id) {
        setSelected((prev) => (prev && prev.id === n.id ? updated : prev));
        setRows((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      }
      setConfirmOnOpen(false);
      showToast('success', `Notification queued to send again${n.recipient ? ` to ${n.recipient}` : ''}.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast('error', notificationErrorMessage(err, 'retry this notification'));
      if ((err as { status?: number })?.status === 409) setReloadKey((k) => k + 1);
    } finally {
      retryingRef.current = false;
      setRetryingId(null);
    }
  };

  const cards: { key: string; label: string; value: number | undefined; tone: string; status: NotificationStatus | '' }[] = [
    { key: 'total', label: 'Total notifications', value: summary?.total, tone: 'is-total', status: '' },
    { key: 'sent', label: 'Sent', value: summary?.SENT, tone: 'is-sent', status: 'SENT' },
    { key: 'pending', label: 'Pending', value: summary?.PENDING, tone: 'is-pending', status: 'PENDING' },
    { key: 'failed', label: 'Failed', value: summary?.FAILED, tone: 'is-failed', status: 'FAILED' },
    { key: 'skipped', label: 'Skipped', value: summary?.SKIPPED, tone: 'is-skipped', status: 'SKIPPED' },
  ];

  const authError = error?.status === 401;
  const forbidden = error?.status === 403;

  return (
    <div className="notif-page">
      <div className="admin-page-head notif-head">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">Monitor outgoing emails, push notifications, and SMS delivery status.</p>
        </div>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setReloadKey((k) => k + 1)}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      </div>

      {!forbidden && !authError && (
        <>
          <div className="notif-kpis" role="group" aria-label="Notification totals">
            {cards.map((card) => (
              <button
                key={card.key}
                type="button"
                className={`notif-kpi ${card.tone}${filters.status === card.status ? ' is-active' : ''}`}
                onClick={() => updateFilter('status', card.status)}
                aria-pressed={filters.status === card.status}
                title={card.status ? `Show ${card.label.toLowerCase()} notifications` : 'Show all statuses'}
              >
                <span className="notif-kpi-label">{card.label}</span>
                <span className="notif-kpi-value">
                  {summaryLoading
                    ? <span className="skeleton" style={{ width: 40, height: 20, display: 'inline-block' }} />
                    : card.value ?? '—'}
                </span>
              </button>
            ))}
          </div>
          <p className="notif-kpi-scope">
            {scopedSummary
              ? 'Totals cover the selected channel, template and user filters, across all pages.'
              : 'Totals cover all notifications, across all pages.'}
          </p>
        </>
      )}

      {(authError || forbidden) ? (
        <div className="panel notif-blocked">
          <AlertCircle size={22} />
          <div>
            <b>{authError ? 'Session expired' : 'Access denied'}</b>
            <span>{error?.message}</span>
          </div>
          {authError && (
            <button type="button" className="btn primary small" onClick={() => logout()}>
              <LogIn size={14} /> Sign in again
            </button>
          )}
        </div>
      ) : (
        <div className="panel">
          <form
            className="notif-filters"
            onSubmit={(e) => {
              e.preventDefault();
              applyUserId();
            }}
          >
            <div className="filter-field notif-search">
              <label htmlFor="nf-search">Search</label>
              <div className="notif-input-icon">
                <Search size={14} aria-hidden="true" />
                <input
                  id="nf-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Recipient or notification ID"
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="filter-field">
              <label htmlFor="nf-status">Status</label>
              <select id="nf-status" value={filters.status} onChange={(e) => updateFilter('status', e.target.value as Filters['status'])}>
                <option value="">All statuses</option>
                {NOTIFICATION_STATUSES.map((s) => <option key={s} value={s}>{humanizeEnum(s)}</option>)}
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="nf-channel">Channel</label>
              <select id="nf-channel" value={filters.channel} onChange={(e) => updateFilter('channel', e.target.value as Filters['channel'])}>
                <option value="">All channels</option>
                {NOTIFICATION_CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="nf-template">Template</label>
              <select id="nf-template" value={filters.template} onChange={(e) => updateFilter('template', e.target.value as Filters['template'])}>
                <option value="">All templates</option>
                {NOTIFICATION_TEMPLATES.map((t) => <option key={t} value={t}>{humanizeEnum(t)}</option>)}
              </select>
            </div>
            <div className="filter-field notif-user">
              <label htmlFor="nf-user">User ID</label>
              <div className="notif-input-action">
                <input
                  id="nf-user"
                  value={userIdDraft}
                  onChange={(e) => setUserIdDraft(e.target.value)}
                  onBlur={applyUserId}
                  placeholder="Customer public ID"
                  autoComplete="off"
                />
                {userIdDraft && (
                  <button
                    type="button"
                    className="notif-input-clear"
                    aria-label="Clear user ID"
                    onClick={() => {
                      setUserIdDraft('');
                      updateFilter('userId', '');
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
            <div className="notif-filter-actions">
              <button type="submit" className="btn primary small" disabled={loading}>Apply</button>
              <button type="button" className="btn ghost small" onClick={clearFilters} disabled={!hasFilters && !userIdDraft}>
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </form>

          {term && !loading && (
            <p className="notif-search-note">
              Search covers the {rows.length} record{rows.length === 1 ? '' : 's'} on this page
              ({visibleRows.length} match{visibleRows.length === 1 ? '' : 'es'}). Use the filters to search across all pages.
            </p>
          )}

          {error && (
            <div className="auth-error notif-inline-error">
              <AlertCircle size={16} /> {error.message}
              <button type="button" className="btn ghost small" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
            </div>
          )}

          <NotificationTable
            rows={visibleRows}
            loading={loading}
            searchActive={Boolean(term) && rows.length > 0}
            page={meta.page}
            size={size}
            totalElements={meta.totalElements}
            totalPages={meta.totalPages}
            canRetry={canRetry}
            retryingId={retryingId}
            onPageChange={setPage}
            onSizeChange={(next) => {
              setSize(next);
              setPage(0);
            }}
            onView={(n) => {
              setConfirmOnOpen(false);
              setSelected(n);
            }}
            onRetry={(n) => {
              setConfirmOnOpen(true);
              setSelected(n);
            }}
          />
        </div>
      )}

      <NotificationDetailsDrawer
        notification={selected}
        canRetry={canRetry}
        retrying={Boolean(selected && retryingId === selected.id)}
        initialConfirm={confirmOnOpen}
        onClose={() => {
          setSelected(null);
          setConfirmOnOpen(false);
        }}
        onRetry={retry}
      />

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
