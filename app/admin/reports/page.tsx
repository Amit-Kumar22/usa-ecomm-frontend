'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import AdminLayout from '../../../components/admin/AdminLayout';
import ReportViewer from '../../../components/admin/reports/ReportViewer';
import { useAuth } from '../../../context/AuthContext';
import { adminReportService } from '../../../services/admin/admin-report.service';
import {
  DEFAULT_REPORT_RANGE,
  isReportRange,
  sameQuery,
  toReportError,
  validateCustomRange,
  type ReportError,
} from '../../../lib/admin-reports';
import type { ReportInfo, ReportQuery } from '../../../types/admin-report.types';

/*
 * Admin Reports (ADMIN and SUPER_ADMIN only — AdminLayout requires an admin role).
 * One tab per report from GET /admin/reports. The open report and its period live
 * in the URL (?report=sales&range=…&from=…&to=…), so refresh, Back/Forward and
 * shared links all show the same view.
 */

function readQuery(range: string | null, from: string | null, to: string | null): ReportQuery {
  if (!isReportRange(range)) return { range: DEFAULT_REPORT_RANGE };
  if (range !== 'CUSTOM') return { range };
  return validateCustomRange(from ?? '', to ?? '')
    ? { range: DEFAULT_REPORT_RANGE }
    : { range, from: from as string, to: to as string };
}

function ReportsInner() {
  const { accessToken, logout } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Selection lives in state; the URL mirrors it (see select()). A real navigation
  // (sidebar link, Back/Forward) changes searchParams and resets the state from it.
  const paramsKey = searchParams.toString();
  const [selection, setSelection] = useState(() => ({
    report: searchParams.get('report'),
    query: readQuery(searchParams.get('range'), searchParams.get('from'), searchParams.get('to')),
  }));
  useEffect(() => {
    const params = new URLSearchParams(paramsKey);
    const next = {
      report: params.get('report'),
      query: readQuery(params.get('range'), params.get('from'), params.get('to')),
    };
    setSelection((prev) => (prev.report === next.report && sameQuery(prev.query, next.query) ? prev : next));
  }, [paramsKey]);
  const { query } = selection;

  const [reports, setReports] = useState<ReportInfo[] | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<ReportError | null>(null);
  const [listReload, setListReload] = useState(0);

  // The report list is loaded once (and again only on Retry).
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setListLoading(true);
    setListError(null);
    adminReportService
      .list(accessToken, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setReports(Array.isArray(list) ? list : []);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const failure = toReportError(cause, 'list');
        setListError(failure);
        if (failure.status === 401) logout();
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, listReload, logout]);

  const activeKey = selection.report ?? reports?.[0]?.report ?? null;
  const active = activeKey ? reports?.find((r) => r.report === activeKey) : undefined;

  const select = useCallback((report: string, next: ReportQuery) => {
    setSelection({ report, query: next });
    const params = new URLSearchParams({ report });
    if (next.range !== DEFAULT_REPORT_RANGE) params.set('range', next.range);
    if (next.range === 'CUSTOM' && next.from && next.to) {
      params.set('from', next.from);
      params.set('to', next.to);
    }
    // Keep the address shareable without a Next.js navigation (no server round trip).
    window.history.replaceState(window.history.state, '', `${pathname}?${params.toString()}`);
  }, [pathname]);

  // Switching tabs keeps the selected period.
  const openReport = useCallback((report: string) => {
    if (report !== activeKey) select(report, query);
  }, [activeKey, select, query]);

  const changeQuery = useCallback((next: ReportQuery) => {
    if (activeKey && !sameQuery(next, query)) select(activeKey, next);
  }, [activeKey, select, query]);

  return (
    <div className="reports-page">
      <div className="report-page-head">
        <h1 className="page-title">Reports</h1>
      </div>

      {listError ? (
        <div className="auth-error report-alert" role="alert">
          <span>{listError.message}</span>
          {listError.status !== 401 && listError.status !== 403 && (
            <button type="button" className="report-btn report-btn-outline" onClick={() => setListReload((n) => n + 1)}>
              Retry
            </button>
          )}
        </div>
      ) : listLoading || !reports ? (
        <div className="report-tabs" aria-busy="true" aria-label="Loading reports">
          {Array.from({ length: 8 }, (_, i) => <span key={i} className="report-tab report-tab-skeleton" />)}
        </div>
      ) : reports.length === 0 ? (
        <div className="report-summary-card">
          <div className="report-empty" role="status">
            <strong>No reports available</strong>
            <span>There are no reports to show for your account.</span>
          </div>
        </div>
      ) : (
        <>
          <nav className="report-tabs" role="tablist" aria-label="Report types">
            {reports.map((info) => (
              <button
                key={info.report}
                type="button"
                role="tab"
                aria-selected={info.report === activeKey}
                className={`report-tab ${info.report === activeKey ? 'active' : ''}`}
                onClick={() => openReport(info.report)}
                title={info.description}
              >
                {info.title}
              </button>
            ))}
          </nav>

          {active ? (
            <ReportViewer
              key={active.report}
              reportKey={active.report}
              info={active}
              query={query}
              onQueryChange={changeQuery}
            />
          ) : (
            <div className="report-summary-card">
              <div className="report-empty" role="alert">
                <strong>Report not found</strong>
                <span>“{activeKey}” is not one of the available reports. Choose a report above.</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <AdminLayout>
      <Suspense fallback={null}>
        <ReportsInner />
      </Suspense>
    </AdminLayout>
  );
}
