import { apiFetch } from '../../lib/api';
import type {
  AdminNotification,
  AdminNotificationPage,
  AdminNotificationQuery,
} from '../../types/admin-notification.types';

const URL = '/api/v1/admin/notifications';

function buildQuery(params: AdminNotificationQuery): string {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.channel) qs.set('channel', params.channel);
  if (params.template) qs.set('template', params.template);
  if (params.userId?.trim()) qs.set('userId', params.userId.trim());
  qs.set('page', String(params.page ?? 0));
  qs.set('size', String(params.size ?? 20));
  return qs.toString();
}

export const adminNotificationService = {
  /** Newest first. ADMIN, SUPER_ADMIN and SUPPORT. */
  list: (params: AdminNotificationQuery, token?: string | null, signal?: AbortSignal) =>
    apiFetch<AdminNotificationPage>(
      `${URL}?${buildQuery(params)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    ),

  /** Only FAILED, retryable messages; queues it again with fresh attempts. ADMIN and SUPER_ADMIN. */
  retry: (notificationId: string, token?: string | null) =>
    apiFetch<AdminNotification>(
      `${URL}/${encodeURIComponent(notificationId)}/retry`,
      { method: 'POST' },
      token ?? undefined,
    ),
};
