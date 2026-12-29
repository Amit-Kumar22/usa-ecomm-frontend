import { apiFetch } from '../../lib/api';
import type { AuditLogPage, AuditLogQuery } from '../../types/admin-audit-log.types';

const URL = '/api/v1/admin/audit-logs';
const FILTER_KEYS = ['entityType', 'entityId', 'actorId', 'action', 'from', 'to'] as const;

function buildQuery(params: AuditLogQuery): string {
  const qs = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = params[key]?.trim();
    if (value) qs.set(key, value);
  }
  qs.set('page', String(params.page ?? 0));
  qs.set('size', String(params.size ?? 20));
  return qs.toString();
}

export const adminAuditLogService = {
  /** Newest first. ADMIN and SUPER_ADMIN. */
  list: (params: AuditLogQuery, token?: string | null, signal?: AbortSignal) =>
    apiFetch<AuditLogPage>(
      `${URL}?${buildQuery(params)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    ),
};
