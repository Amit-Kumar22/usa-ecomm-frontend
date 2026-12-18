// Helpers for the admin Reports module: periods, validation, readable errors and
// value formatting driven by the column types the API returns.

import type { ApiError } from './api';
import type {
  ReportColumnType,
  ReportExportFormat,
  ReportQuery,
  ReportRange,
  ReportValue,
} from '../types/admin-report.types';

export const DEFAULT_REPORT_RANGE: ReportRange = 'LAST_30_DAYS';

export const REPORT_RANGE_OPTIONS: { value: ReportRange; label: string }[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'LAST_7_DAYS', label: 'Last 7 Days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 Days' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
  { value: 'CUSTOM', label: 'Custom Date Range' },
];

const RANGE_VALUES = new Set<string>(REPORT_RANGE_OPTIONS.map((o) => o.value));
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isReportRange(value: unknown): value is ReportRange {
  return typeof value === 'string' && RANGE_VALUES.has(value);
}

export function rangeLabel(range: ReportRange): string {
  return REPORT_RANGE_OPTIONS.find((o) => o.value === range)?.label ?? range;
}

/** Today as YYYY-MM-DD in the browser's local time (for the date inputs' max). */
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Returns an error message, or null when the custom range is usable. */
export function validateCustomRange(from: string, to: string): string | null {
  if (!from && !to) return 'Select both a From date and a To date.';
  if (!from) return 'Select a From date.';
  if (!to) return 'Select a To date.';
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) return 'Enter dates in YYYY-MM-DD format.';
  if (from > to) return 'The From date cannot be later than the To date.';
  return null;
}

/** Same period, compared by value (prevents refetching an identical query). */
export function sameQuery(a: ReportQuery, b: ReportQuery): boolean {
  if (a.range !== b.range) return false;
  return a.range !== 'CUSTOM' || (a.from === b.from && a.to === b.to);
}

// ---------- Errors ----------

export type ReportErrorContext = 'list' | 'report' | 'export';

export interface ReportError {
  message: string;
  status?: number;
  code?: string;
}

function errorCode(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  const code = d.errorCode ?? d.code;
  return typeof code === 'string' ? code : undefined;
}

function errorText(data: unknown): string {
  if (!data || typeof data !== 'object') return typeof data === 'string' ? data : '';
  const d = data as Record<string, unknown>;
  return [d.detail, d.message, d.title].filter((v) => typeof v === 'string').join(' ');
}

/** Maps API failures to messages an admin can act on; never shows raw backend text. */
export function toReportError(err: unknown, context: ReportErrorContext): ReportError {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return { message: 'The request was cancelled.' };
  }
  const apiErr = err as ApiError | undefined;
  const status = apiErr?.status;
  const code = errorCode(apiErr?.data);

  if (code === 'EXCHANGE_RATE_MISSING' || status === 422) {
    return {
      status, code,
      message: 'This report needs a USD/INR exchange rate. Ask an administrator to configure the USD/INR exchange rate in Settings → Exchange Rates, then try again.',
    };
  }
  switch (status) {
    case 400: {
      const tooManyRows = /\brows?\b|too (many|large)|limit/i.test(errorText(apiErr?.data));
      return {
        status, code,
        message: tooManyRows
          ? 'This report has too many rows for the selected period. Choose a shorter date range and try again.'
          : 'The selected date range is not valid. Check the From and To dates and try again.',
      };
    }
    case 401:
      return { status, code, message: 'Your admin session has expired. Please sign in again to continue.' };
    case 403:
      return { status, code, message: 'Access denied. Reports are available to ADMIN and SUPER_ADMIN accounts only.' };
    case 404:
      return { status, code, message: 'This report does not exist or is no longer available. Go back and choose another report.' };
    default:
      break;
  }
  if (status === undefined) {
    return { message: 'Could not reach the server. Check your connection and try again.' };
  }
  const fallback: Record<ReportErrorContext, string> = {
    list: 'The list of reports could not be loaded. Please try again.',
    report: 'The report could not be loaded. Please try again.',
    export: 'The export could not be downloaded. Please try again.',
  };
  return { status, code, message: fallback[context] };
}

// ---------- Formatting ----------

const NUMERIC_TYPES = new Set(['INTEGER', 'DECIMAL', 'MONEY', 'PERCENT']);

export function isNumericColumn(type: ReportColumnType | string): boolean {
  return NUMERIC_TYPES.has(String(type).toUpperCase());
}

function toNumber(value: ReportValue): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const integerFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimalFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
const percentFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-01" → "Dec 1, 2026" without any time-zone shift. */
export function formatIsoDate(value: string | null | undefined): string {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  return `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${Number(m[3])}, ${m[1]}`;
}

/** A UTC instant shown in the report's time zone. */
export function formatDateTime(value: string | null | undefined, timeZone?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const options: Intl.DateTimeFormatOptions = {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  };
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: timeZone || undefined }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

/** The ISO currency a MONEY column's label names, e.g. "Revenue (USD)" → "USD". */
export function currencyFromLabel(label?: string): string | null {
  // "(USD)" in brackets, or a well-known code on its own; never words like "GST" or "SKU".
  const m = label ? (/\(([A-Z]{3})\)/.exec(label) ?? /\b(USD|INR|EUR|GBP|CAD|AUD)\b/.exec(label)) : null;
  if (!m) return null;
  try {
    new Intl.NumberFormat('en-US', { style: 'currency', currency: m[1] });
    return m[1];
  } catch {
    return null;
  }
}

const currencyFormats = new Map<string, Intl.NumberFormat>();
function currencyFormat(currency: string): Intl.NumberFormat {
  let f = currencyFormats.get(currency);
  if (!f) {
    f = new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
    currencyFormats.set(currency, f);
  }
  return f;
}

/** "America/New_York" → "New York time". */
export function timeZoneLabel(timeZone?: string | null): string {
  if (!timeZone) return '';
  const city = timeZone.split('/').pop()?.replace(/_/g, ' ');
  return city && city !== timeZone ? `${city} time` : timeZone;
}

/** Formats one cell for display according to the API's column type (and, for MONEY, its label's currency). */
export function formatReportValue(
  value: ReportValue,
  type: ReportColumnType | string,
  timeZone?: string,
  label?: string,
): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (String(type).toUpperCase()) {
    case 'INTEGER': {
      const n = toNumber(value);
      return n === null ? String(value) : integerFormat.format(n);
    }
    case 'MONEY': {
      // Major units; the currency is part of the column label.
      const n = toNumber(value);
      if (n === null) return String(value);
      const currency = currencyFromLabel(label);
      return currency ? currencyFormat(currency).format(n) : moneyFormat.format(n);
    }
    case 'DECIMAL': {
      const n = toNumber(value);
      return n === null ? String(value) : decimalFormat.format(n);
    }
    case 'PERCENT': {
      const n = toNumber(value);
      return n === null ? String(value) : `${percentFormat.format(n)}%`;
    }
    case 'DATE':
      return formatIsoDate(String(value));
    case 'DATETIME':
      return formatDateTime(String(value), timeZone);
    default:
      return typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  }
}

// ---------- Export ----------

const MIME: Record<ReportExportFormat, string> = {
  CSV: 'text/csv',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Used only when the server's Content-Disposition filename is not readable. */
export function fallbackExportFilename(report: string, format: ReportExportFormat, query: ReportQuery): string {
  const period = query.range === 'CUSTOM' && query.from && query.to
    ? `${query.from}_to_${query.to}`
    : query.range.toLowerCase().replace(/_/g, '-');
  const safeReport = report.replace(/[^a-z0-9-]+/gi, '-');
  return `${safeReport}-report_${period}.${format === 'CSV' ? 'csv' : 'xlsx'}`;
}

export function exportMimeType(format: ReportExportFormat): string {
  return MIME[format];
}
