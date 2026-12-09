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

export interface MarkAllNotificationsReadResponse {
  unread: number;
}
