/** Outgoing message record from GET /api/v1/admin/notifications. Its content is never exposed. */
export type NotificationStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
export type NotificationChannel = 'EMAIL' | 'PUSH' | 'SMS';
export type NotificationCategory = 'TRANSACTIONAL' | 'MARKETING' | 'STAFF';
/** Every template GET /api/v1/admin/notifications accepts (OpenAPI enum, same order). */
export type NotificationTemplate =
  | 'EMAIL_VERIFICATION'
  | 'SIGN_IN_CODE'
  | 'GIFT_CARD'
  | 'RETURN_UPDATE'
  | 'SUBSCRIPTION_BOX'
  | 'WELCOME'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGED'
  | 'STAFF_INVITATION'
  | 'ORDER_CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'ORDER_SHIPPED'
  | 'ORDER_OUT_FOR_DELIVERY'
  | 'ORDER_DELIVERED'
  | 'ORDER_CANCELLED'
  | 'REFUND_ISSUED'
  | 'ISSUE_UPDATE'
  | 'BACK_IN_STOCK'
  | 'PRICE_DROP'
  | 'REVIEW_APPROVED'
  | 'REVIEW_REJECTED'
  | 'QUESTION_ANSWERED'
  | 'ABANDONED_CART'
  | 'ORDER_REVIEW_ALERT'
  | 'INVENTORY_ALERT';

export interface AdminNotification {
  id: string;
  /** Email address or phone number; null for push. */
  recipient?: string | null;
  /** Customer publicId; null for staff alerts. */
  userId?: string | null;
  channel?: NotificationChannel | null;
  template?: NotificationTemplate | null;
  subject?: string | null;
  category?: NotificationCategory | null;
  status?: NotificationStatus | null;
  attempts?: number | null;
  /** True when POST …/retry can send it again. */
  retryable?: boolean | null;
  lastError?: string | null;
  nextAttemptAt?: string | null;
  createdAt?: string | null;
  sentAt?: string | null;
}

export interface AdminNotificationPage {
  content: AdminNotification[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminNotificationQuery {
  status?: NotificationStatus;
  channel?: NotificationChannel;
  template?: NotificationTemplate;
  userId?: string;
  page?: number;
  size?: number;
}
