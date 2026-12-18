'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminReportService } from '../../../services/admin/admin-report.service';
import { downloadBlob } from '../../../lib/admin-orders';
import {
  exportMimeType,
  fallbackExportFilename,
  formatDateTime,
  formatIsoDate,
  rangeLabel,
  timeZoneLabel,
  toReportError,
  type ReportError,
} from '../../../lib/admin-reports';
import type { Report, ReportExportFormat, ReportInfo, ReportQuery } from '../../../types/admin-report.types';
import ReportRangeFilter from './ReportRangeFilter';
import ReportTable from './ReportTable';

interface ReportViewerProps {
  reportKey: string;
  /** Catalogue entry: title, description and whether it uses a period. */
  info?: ReportInfo;
  query: ReportQuery;
  onQueryChange: (query: ReportQuery) => void;
}

type Toast = { type: 'success' | 'error'; message: string };

function formatPeriod(from: string, to: string): string {
  const a = formatIsoDate(from);
  const b = formatIsoDate(to);
  if (from === to) return a;
  // "Nov 1, 2026 – Nov 30, 2026" → "Nov 1 – Nov 30, 2026" within one year.
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.replace(/, \d{4}$/, '')} – ${b}` : `${a} – ${b}`;
}

export default function ReportViewer({ reportKey, info, query, onQueryChange }: ReportViewerProps) {
  const { accessToken, logout } = useAuth();
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ReportError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);
  const [exportError, setExportError] = useState<ReportError | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportAbort = useRef<AbortController | null>(null);

  const usesPeriod = info?.usesPeriod ?? true;
  // Reports that ignore the period are always requested with the default range.
  const requestQuery: ReportQuery = usesPeriod ? query : { range: 'LAST_30_DAYS' };
  const { range, from, to } = requestQuery;

  const showToast = useCallback((next: Toast) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    exportAbort.current?.abort();
  }, []);

  // One request per report + period; a newer request cancels the one in flight.
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    adminReportService
      .get(reportKey, { range, from, to }, accessToken, controller.signal)
      .then((report) => {
        if (controller.signal.aborted) return;
        setData({
          ...report,
          columns: Array.isArray(report.columns) ? report.columns : [],
          rows: Array.isArray(report.rows) ? report.rows : [],
          notes: Array.isArray(report.notes) ? report.notes : [],
        });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const failure = toReportError(cause, 'report');
        setData(null);
        setError(failure);
        if (failure.status === 401) logout();
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, reportKey, range, from, to, reloadKey, logout]);

  const runExport = async (format: ReportExportFormat) => {
    if (!accessToken || exporting) return;
    const controller = new AbortController();
    exportAbort.current = controller;
    setExporting(format);
    setExportError(null);
    const kind = format === 'CSV' ? 'CSV' : 'Excel';
    try {
      const file = await adminReportService.export(reportKey, format, requestQuery, accessToken, controller.signal);
      if (controller.signal.aborted) return;
      const blob = file.blob.type ? file.blob : new Blob([file.blob], { type: file.contentType || exportMimeType(format) });
      const filename = file.filename || fallbackExportFilename(reportKey, format, requestQuery);
      downloadBlob(blob, filename);
      showToast({ type: 'success', message: `${kind} downloaded: ${filename}` });
    } catch (cause: unknown) {
      if (controller.signal.aborted) return;
      const failure = toReportError(cause, 'export');
      setExportError(failure);
      showToast({ type: 'error', message: `${kind} download failed.` });
      if (failure.status === 401) logout();
    } finally {
      if (exportAbort.current === controller) exportAbort.current = null;
      if (!controller.signal.aborted) setExporting(null);
    }
  };

  const blocked = error?.status === 403 || error?.status === 404;
  const exportDisabled = Boolean(exporting) || loading || blocked || !data;
  const zone = timeZoneLabel(data?.timeZone);

  let periodText: string;
  if (!usesPeriod) {
    periodText = data?.generatedAt ? `Current snapshot · as of ${formatDateTime(data.generatedAt, data.timeZone)}` : 'Current snapshot';
  } else if (data?.from && data?.to) {
    periodText = formatPeriod(data.from, data.to);
  } else {
    periodText = rangeLabel(range);
  }

  return (
    <>
      <div className="report-toolbar-card">
        <div className="report-toolbar-left">
          {usesPeriod && (
            <ReportRangeFilter
              value={query}
              shownFrom={data?.from}
              shownTo={data?.to}
              disabled={loading && !data}
              onApply={onQueryChange}
            />
          )}
          <span className="report-period">
            {periodText}{zone && <> · {zone}</>}
            {loading && data && <Loader2 size={12} className="report-spin" aria-label="Updating" />}
          </span>
        </div>
        <div className="report-actions">
          <button
            type="button"
            className="report-btn report-btn-outline"
            onClick={() => runExport('CSV')}
            disabled={exportDisabled}
            aria-busy={exporting === 'CSV'}
          >
            {exporting === 'CSV' && <Loader2 size={13} className="report-spin" aria-hidden="true" />}
            {exporting === 'CSV' ? 'Downloading…' : 'Download CSV'}
          </button>
          <button
            type="button"
            className="report-btn report-btn-solid"
            onClick={() => runExport('XLSX')}
            disabled={exportDisabled}
            aria-busy={exporting === 'XLSX'}
          >
            {exporting === 'XLSX' && <Loader2 size={13} className="report-spin" aria-hidden="true" />}
            {exporting === 'XLSX' ? 'Downloading…' : 'Download Excel'}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="auth-error report-alert" role="alert">
          <span>{exportError.message}</span>
          <button type="button" className="report-alert-close" onClick={() => setExportError(null)} aria-label="Dismiss export error">×</button>
        </div>
      )}

      {error ? (
        <div className="auth-error report-alert" role="alert">
          <span>
            {error.message}
            {(error.code === 'EXCHANGE_RATE_MISSING' || error.status === 422) && (
              <> <Link href="/admin/settings" className="report-inline-link">Open Settings</Link></>
            )}
          </span>
          {!blocked && error.status !== 401 && (
            <button type="button" className="report-btn report-btn-outline" onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
          )}
        </div>
      ) : (
        <section className={`report-summary-card ${loading && data ? 'is-refreshing' : ''}`} aria-busy={loading} aria-labelledby="report-title">
          <h2 id="report-title">{data?.title || info?.title || 'Report'}</h2>
          {info?.description && <p>{info.description}</p>}

          {loading && !data ? (
            <div className="report-loading" role="status">
              <Loader2 size={16} className="report-spin" aria-hidden="true" /> Loading report…
            </div>
          ) : data ? (
            <>
              <ReportTable columns={data.columns} rows={data.rows} totals={data.totals} timeZone={data.timeZone} />
              {data.notes && data.notes.length > 0 && (
                <ul className="report-notes" aria-label="Notes">
                  {data.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
              )}
              {data.generatedAt && (
                <p className="report-generated">Generated {formatDateTime(data.generatedAt, data.timeZone)}</p>
              )}
            </>
          ) : null}
        </section>
      )}

      {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}
    </>
  );
}
