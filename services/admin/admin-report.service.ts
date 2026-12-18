import { apiFetch, apiFetchFile, type ApiFile } from '../../lib/api';
import type {
  Report,
  ReportExportFormat,
  ReportInfo,
  ReportQuery,
} from '../../types/admin-report.types';

const BASE = '/api/v1/admin/reports';

function periodParams(query: ReportQuery): URLSearchParams {
  const params = new URLSearchParams({ range: query.range });
  if (query.range === 'CUSTOM') {
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
  }
  return params;
}

export const adminReportService = {
  /** The reports this admin can run. */
  list(token?: string | null, signal?: AbortSignal): Promise<ReportInfo[]> {
    return apiFetch<ReportInfo[]>(BASE, { cache: 'no-store', signal }, token ?? undefined);
  },

  /** Runs one report for a period. */
  get(report: string, query: ReportQuery, token?: string | null, signal?: AbortSignal): Promise<Report> {
    return apiFetch<Report>(
      `${BASE}/${encodeURIComponent(report)}?${periodParams(query).toString()}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
  },

  /** Downloads the server-generated CSV or XLSX file for a report and period. */
  export(
    report: string,
    format: ReportExportFormat,
    query: ReportQuery,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<ApiFile> {
    const params = periodParams(query);
    params.set('format', format);
    return apiFetchFile(
      `${BASE}/${encodeURIComponent(report)}/export?${params.toString()}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
  },
};
