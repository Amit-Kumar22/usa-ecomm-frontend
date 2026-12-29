'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, LogIn, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminAuditLogService } from '../../../services/admin/admin-audit-log.service';
import type { AuditLog } from '../../../types/admin-audit-log.types';
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_SUGGESTIONS,
  EMPTY_AUDIT_FILTERS,
  auditErrorMessage,
  hasAuditFilters,
  toAuditQuery,
  validateAuditFilters,
  type AuditFilters,
} from '../../../lib/admin-audit-logs';
import AuditLogTable from './AuditLogTable';
import AuditLogDrawer from './AuditLogDrawer';
import styles from './AuditLogs.module.css';

/** What the API is asked for. A new object always refetches, even with equal values. */
interface Request {
  filters: AuditFilters;
  page: number;
  size: number;
}

export default function AuditLogsManager() {
  const { accessToken, logout } = useAuth();

  const [draft, setDraft] = useState<AuditFilters>(EMPTY_AUDIT_FILTERS);
  const [request, setRequest] = useState<Request>({ filters: EMPTY_AUDIT_FILTERS, page: 0, size: 20 });
  const [filterError, setFilterError] = useState<string | null>(null);

  const [rows, setRows] = useState<AuditLog[]>([]);
  const [totals, setTotals] = useState({ totalElements: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [selected, setSelected] = useState<AuditLog | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const { filters, page, size } = request;
    setLoading(true);
    setError(null);

    adminAuditLogService
      .list({ ...toAuditQuery(filters), page, size }, accessToken, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const content = Array.isArray(res?.content) ? res.content : [];
        const totalPages = res?.totalPages ?? 0;
        // The result set can shrink between requests; step back to the last real page.
        if (content.length === 0 && totalPages > 0 && page >= totalPages) {
          setRequest((prev) => ({ ...prev, page: totalPages - 1 }));
          return;
        }
        setRows(content);
        setTotals({ totalElements: res?.totalElements ?? content.length, totalPages });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setRows([]);
        setTotals({ totalElements: 0, totalPages: 0 });
        setError({ message: auditErrorMessage(err), status: (err as { status?: number })?.status });
        setLoading(false);
      });

    return () => controller.abort();
  }, [accessToken, request]);

  const setField = <K extends keyof AuditFilters>(key: K, value: AuditFilters[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFilterError(null);
  };

  const applyFilters = () => {
    const problem = validateAuditFilters(draft);
    setFilterError(problem);
    if (!problem) setRequest((prev) => ({ ...prev, filters: draft, page: 0 }));
  };

  const clearFilters = () => {
    setDraft(EMPTY_AUDIT_FILTERS);
    setFilterError(null);
    if (hasAuditFilters(request.filters)) {
      setRequest((prev) => ({ ...prev, filters: EMPTY_AUDIT_FILTERS, page: 0 }));
    }
  };

  const reload = () => setRequest((prev) => ({ ...prev }));

  const authError = error?.status === 401;
  const blocked = authError || error?.status === 403;

  return (
    <div>
      <div className="admin-page-head notif-head">
        <div>
          <h1 className="page-title">Audit Logs</h1>
          <p className="page-sub">See who created, updated or deleted records, and what changed.</p>
        </div>
        <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      </div>

      {blocked ? (
        <div className="panel notif-blocked" role="alert">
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
            className={`notif-filters ${styles.filters}`}
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
          >
            <div className="filter-field">
              <label htmlFor="al-entity-type">Entity type</label>
              <input
                id="al-entity-type"
                list="al-entity-types"
                value={draft.entityType}
                onChange={(e) => setField('entityType', e.target.value)}
                placeholder="e.g. Product"
                autoComplete="off"
              />
              <datalist id="al-entity-types">
                {AUDIT_ENTITY_SUGGESTIONS.map((type) => <option key={type} value={type} />)}
              </datalist>
            </div>
            <div className="filter-field">
              <label htmlFor="al-entity-id">Entity ID</label>
              <input
                id="al-entity-id"
                value={draft.entityId}
                onChange={(e) => setField('entityId', e.target.value)}
                placeholder="Full entity ID"
                autoComplete="off"
              />
            </div>
            <div className="filter-field">
              <label htmlFor="al-actor-id">Actor ID</label>
              <input
                id="al-actor-id"
                value={draft.actorId}
                onChange={(e) => setField('actorId', e.target.value)}
                placeholder="Full staff user ID"
                autoComplete="off"
              />
            </div>
            <div className="filter-field">
              <label htmlFor="al-action">Action</label>
              <select id="al-action" value={draft.action} onChange={(e) => setField('action', e.target.value as AuditFilters['action'])}>
                <option value="">All actions</option>
                {AUDIT_ACTIONS.map((action) => <option key={action} value={action}>{action}</option>)}
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="al-from">From date</label>
              <input id="al-from" type="date" value={draft.fromDate} max={draft.toDate || undefined} onChange={(e) => setField('fromDate', e.target.value)} />
            </div>
            <div className="filter-field">
              <label htmlFor="al-to">To date</label>
              <input id="al-to" type="date" value={draft.toDate} min={draft.fromDate || undefined} onChange={(e) => setField('toDate', e.target.value)} />
            </div>
            <div className={`notif-filter-actions ${styles.actions}`}>
              <button
                type="button"
                className="btn ghost small"
                onClick={clearFilters}
                disabled={!hasAuditFilters(draft) && !hasAuditFilters(request.filters)}
              >
                <RotateCcw size={13} /> Clear Filters
              </button>
              <button type="submit" className="btn primary small" disabled={loading}>
                <Search size={13} /> Apply Filters
              </button>
            </div>
          </form>

          {filterError && (
            <div className="auth-error notif-inline-error" role="alert"><AlertCircle size={16} /> {filterError}</div>
          )}

          {error ? (
            <div className="payment-empty" role="alert">
              <span className="payment-empty-icon"><AlertCircle size={22} /></span>
              <b>Could not load audit logs</b>
              <span>{error.message}</span>
              <button type="button" className="btn ghost small" onClick={reload}><RefreshCw size={14} /> Try again</button>
            </div>
          ) : (
            <AuditLogTable
              rows={rows}
              loading={loading}
              filtered={hasAuditFilters(request.filters)}
              page={request.page}
              size={request.size}
              totalElements={totals.totalElements}
              totalPages={totals.totalPages}
              onPageChange={(page) => setRequest((prev) => ({ ...prev, page }))}
              onSizeChange={(size) => setRequest((prev) => ({ ...prev, size, page: 0 }))}
              onView={setSelected}
            />
          )}
        </div>
      )}

      {selected && <AuditLogDrawer log={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
