import type { AuditAction, AuditLog, AuditLogQuery } from '../types/admin-audit-log.types';

export const AUDIT_ACTIONS: AuditAction[] = ['CREATE', 'UPDATE', 'DELETE'];

/** Suggestions only (the names the API documents); any entity class can be typed. */
export const AUDIT_ENTITY_SUGGESTIONS = [
  'CustomerOrder',
  'Product',
  'ProductVariant',
  'Refund',
  'StockAdjustment',
  'StoreSettings',
  'User',
];

export interface AuditFilters {
  entityType: string;
  entityId: string;
  actorId: string;
  action: AuditAction | '';
  /** YYYY-MM-DD, in the admin's local time. */
  fromDate: string;
  toDate: string;
}

export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  entityType: '',
  entityId: '',
  actorId: '',
  action: '',
  fromDate: '',
  toDate: '',
};

export function hasAuditFilters(filters: AuditFilters): boolean {
  return Object.values(filters).some((value) => value.trim() !== '');
}

export function validateAuditFilters(filters: AuditFilters): string | null {
  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    return 'The From date cannot be later than the To date.';
  }
  return null;
}

/** Local midnight of a YYYY-MM-DD date, moved by whole days, as ISO-8601. */
function localDayStart(date: string, addDays = 0): string | undefined {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return undefined;
  const value = new Date(year, month - 1, day + addDays);
  return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
}

/** The API's `to` is exclusive, so the chosen To date is sent as the start of the next day. */
export function toAuditQuery(filters: AuditFilters): AuditLogQuery {
  return {
    entityType: filters.entityType.trim() || undefined,
    entityId: filters.entityId.trim() || undefined,
    actorId: filters.actorId.trim() || undefined,
    action: filters.action || undefined,
    from: localDayStart(filters.fromDate),
    to: localDayStart(filters.toDate, 1),
  };
}

export function formatAuditDate(value?: string | null, detailed = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    ...(detailed ? { timeZoneName: 'short' as const } : {}),
  });
}

export function auditRoles(roles: AuditLog['actorRoles']): string[] {
  return (roles ?? '').split(/[\s,]+/).map((role) => role.replace(/^ROLE_/, '')).filter(Boolean);
}

export interface AuditChange {
  field: string;
  before: unknown;
  after: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> => (
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
);

/** Null when `changes` is not in the documented {field: {before, after}} shape. */
export function auditChanges(changes: unknown): AuditChange[] | null {
  if (changes === null || changes === undefined) return [];
  if (!isRecord(changes)) return null;
  const rows: AuditChange[] = [];
  for (const [field, value] of Object.entries(changes)) {
    if (!isRecord(value) || !('before' in value || 'after' in value)) return null;
    rows.push({ field, before: value.before, after: value.after });
  }
  return rows;
}

/** Null for "no value"; an empty string is reported as such, since that can be the change. */
export function formatAuditValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value === '') return '(empty text)';
  return typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
}

export function auditErrorMessage(err: unknown): string {
  const status = (err as { status?: number })?.status;
  switch (status) {
    case 400: return 'The server did not accept these filters. Check the values and try again.';
    case 401: return 'Your admin session expired. Sign in again to continue.';
    case 403: return 'Audit logs are available to ADMIN and SUPER_ADMIN accounts only.';
    case undefined: return 'Could not reach the server. Check your connection and try again.';
    default: return 'The audit logs could not be loaded. Please try again.';
  }
}
