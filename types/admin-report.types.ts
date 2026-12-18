// Admin reports — GET /api/v1/admin/reports, /reports/{report}, /reports/{report}/export

export type ReportRange =
  | 'TODAY'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'CUSTOM';

export type ReportExportFormat = 'CSV' | 'XLSX';

/** One entry of the report catalogue. */
export interface ReportInfo {
  /** Path key, e.g. "sales". */
  report: string;
  title: string;
  description: string;
  /** False when the report shows the current state and ignores the range. */
  usesPeriod: boolean;
}

export type ReportColumnType =
  | 'TEXT'
  | 'INTEGER'
  | 'DECIMAL'
  | 'MONEY'
  | 'PERCENT'
  | 'DATE'
  | 'DATETIME';

export interface ReportColumn {
  key: string;
  /** For MONEY columns the label carries the currency, e.g. "Revenue (USD)". */
  label: string;
  type: ReportColumnType | string;
}

export type ReportValue = string | number | boolean | null | undefined;
export type ReportRow = Record<string, ReportValue>;

export interface Report {
  report: string;
  title: string;
  /** Null for reports that ignore the period. */
  from: string | null;
  to: string | null;
  generatedAt: string;
  timeZone: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  /** Sums of the numeric columns that add up; null when there are none. */
  totals: ReportRow | null;
  notes: string[] | null;
}

/** The period a report is run for. from/to (YYYY-MM-DD) only with CUSTOM. */
export interface ReportQuery {
  range: ReportRange;
  from?: string;
  to?: string;
}
