import { apiFetch } from '../../lib/api';
import type {
  AdminDashboardRange,
  AdminDashboardResponse,
} from '../../types/admin-dashboard.types';

export interface AdminDashboardQuery {
  range: AdminDashboardRange;
  from?: string;
  to?: string;
}

export async function getAdminDashboard(
  query: AdminDashboardQuery,
  token?: string | null,
  signal?: AbortSignal,
): Promise<AdminDashboardResponse> {
  const params = new URLSearchParams({ range: query.range });
  if (query.range === 'CUSTOM') {
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
  }

  return apiFetch<AdminDashboardResponse>(
    `/api/v1/admin/dashboard?${params.toString()}`,
    { cache: 'no-store', signal },
    token ?? undefined,
  );
}
