export interface CustomerNotification {
  body: string;
  createdAt: string;
  id: string;
  link?: string | null;
  read: boolean;
  referenceId?: string | null;
  referenceType?: string | null;
  title: string;
  type: string;
}

export interface CustomerNotificationPage {
  content: CustomerNotification[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** The read-all response body is not documented; only its success matters. */
export interface MarkAllNotificationsReadResponse {
  unread?: number;
}

export interface UnreadNotificationCountResponse {
  unread: number;
}

/** Broadcast by NotificationContext so every open notification view stays in sync. */
export type NotificationChange =
  | { kind: 'read'; id: string }
  | { kind: 'all-read' }
  | { kind: 'removed'; id: string };
