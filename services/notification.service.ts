import { apiFetch } from '../lib/api';
import type {
  CustomerNotification,
  CustomerNotificationPage,
  MarkAllNotificationsReadResponse,
  UnreadNotificationCountResponse,
} from '../types/notification.types';

const notificationsPath = '/api/v1/me/notifications';

export const notificationService = {
  list(
    options: { unreadOnly: boolean; page: number; size: number },
    token: string,
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams({
      page: String(options.page),
      size: String(options.size),
    });
    if (options.unreadOnly) params.set('unreadOnly', 'true');

    return apiFetch<CustomerNotificationPage>(
      `${notificationsPath}?${params.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  unreadCount(token: string, signal?: AbortSignal) {
    return apiFetch<UnreadNotificationCountResponse>(
      `${notificationsPath}/unread-count`,
      { cache: 'no-store', signal },
      token,
    );
  },

  markRead(notificationId: string, token: string) {
    return apiFetch<CustomerNotification>(
      `${notificationsPath}/${encodeURIComponent(notificationId)}/read`,
      { method: 'POST' },
      token,
    );
  },

  markAllRead(token: string) {
    return apiFetch<MarkAllNotificationsReadResponse>(
      `${notificationsPath}/read-all`,
      { method: 'POST' },
      token,
    );
  },

  unsubscribe(token: string) {
    return apiFetch<void>(
      '/api/v1/public/notifications/unsubscribe',
      {
        method: 'POST',
        body: JSON.stringify({ token }),
      },
    );
  },
};
