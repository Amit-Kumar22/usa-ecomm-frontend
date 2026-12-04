import type { CsvImportReport, CsvRowError } from '../types/product-csv.types';

const REPORT_KEYS = ['applied', 'dryRun', 'totalRows', 'rowsWithErrors'];

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function normalizeMessage(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const msg = o.message ?? o.defaultMessage ?? o.detail ?? o.msg;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  return null;
}

function normalizeRowError(value: unknown): CsvRowError | null {
  if (typeof value === 'string') {
    const message = value.trim();
    return message ? { messages: [message] } : null;
  }
  if (!value || typeof value !== 'object') return null;

  const o = value as Record<string, unknown>;
  const messages: string[] = [];

  const rawMessages = Array.isArray(o.messages)
    ? o.messages
    : Array.isArray(o.errors)
      ? o.errors
      : [];
  for (const item of rawMessages) {
    const msg = normalizeMessage(item);
    if (msg) messages.push(msg);
  }

  const single = normalizeMessage(o.message ?? o.error ?? o.detail);
  if (single) messages.push(single);

  return {
    row: toOptionalNumber(o.row ?? o.rowNumber ?? o.line),
    sku: toOptionalString(o.sku),
    productSlug: toOptionalString(o.productSlug ?? o.product_slug),
    messages: messages.length > 0 ? messages : ['Validation error'],
  };
}

export function normalizeCsvImportReport(raw: unknown): CsvImportReport | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const data = raw as Record<string, unknown>;
  const looksLikeReport = REPORT_KEYS.some((key) => key in data);
  if (!looksLikeReport) return null;

  const rawErrors = Array.isArray(data.errors) ? data.errors : [];
  const errors: CsvRowError[] = [];
  for (const item of rawErrors) {
    const normalized = normalizeRowError(item);
    if (normalized) errors.push(normalized);
  }

  return {
    applied: data.applied === true,
    dryRun: data.dryRun === true,
    errors,
    productsCreated: toNumber(data.productsCreated),
    productsUpdated: toNumber(data.productsUpdated),
    rowsWithErrors:
      data.rowsWithErrors === undefined || data.rowsWithErrors === null
        ? errors.length
        : toNumber(data.rowsWithErrors),
    totalRows: toNumber(data.totalRows),
    variantsCreated: toNumber(data.variantsCreated),
    variantsUpdated: toNumber(data.variantsUpdated),
  };
}

const CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/x-csv',
  'text/x-csv',
  'text/comma-separated-values',
  'text/plain',
  'application/vnd.ms-excel',
]);

export function isCsvFile(file: File): boolean {
  if (!file.name.toLowerCase().endsWith('.csv')) return false;
  const type = (file.type || '').split(';')[0].trim().toLowerCase();
  if (!type) return true;
  if (type === 'application/octet-stream') return true;
  return CSV_MIME_TYPES.has(type);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function productCsvFilename(now: Date = new Date()): string {
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}`;
  return `products-${stamp}.csv`;
}

export async function ensureUtf8Bom(blob: Blob): Promise<Blob> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  const hasBom =
    buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf;
  if (hasBom) return blob;
  return new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), buffer], {
    type: blob.type || 'text/csv;charset=utf-8',
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function apiErrorStatus(error: unknown): number | undefined {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof (error as { status?: unknown }).status === 'number'
  ) {
    return (error as { status: number }).status;
  }
  return undefined;
}

export function apiErrorData(error: unknown): unknown {
  if (error && typeof error === 'object' && 'data' in error) {
    return (error as { data?: unknown }).data;
  }
  return undefined;
}

export function describeCsvError(error: unknown, fallback: string): string {
  const status = apiErrorStatus(error);
  if (status === 401) {
    return 'Not authenticated. Your session may have expired. Please log in again.';
  }
  if (status === 403) {
    return 'Insufficient permissions. This action requires ADMIN or SUPER_ADMIN.';
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
