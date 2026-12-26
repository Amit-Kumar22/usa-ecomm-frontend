export interface CustomerProfile {
  id: string | number;
  fullName: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  googleLinked: boolean;
  accountStatus: string;
  roles: string[];
  createdAt: string;
  lastLoginAt: string | null;
  /** Mirrors the API's hasPassword (false for password-less and Google-only accounts). */
  passwordAvailable: boolean;
  hasPassword?: boolean;
  marketingConsent: boolean;
  [key: string]: unknown;
}

export interface UpdateProfileRequest {
  fullName: string;
  phone: string;
}

export interface AccountDeletionRequest {
  currentPassword: string;
}

export interface MarketingConsentRequest {
  optIn: boolean;
}

/** GET/PUT /api/v1/me/notification-preferences response (OpenAPI schema NotificationPreferences). */
export interface NotificationPreferences {
  /** Order, payment and account emails are always sent (read-only). */
  orderEmails?: boolean;
  /** Offers and cart reminders by email. Same setting as /me/marketing-consent. */
  marketingEmails?: boolean;
  /** Set by the server whenever marketing consent changes. */
  marketingConsentUpdatedAt?: string | null;
  /** False when the server sends no push notifications. */
  pushAvailable?: boolean;
  pushMarketing?: boolean;
  pushOrderUpdates?: boolean;
  /** False when the server sends no SMS, or the profile has no phone number. */
  smsAvailable?: boolean;
  smsOrderUpdates?: boolean;
}

/** PUT /api/v1/me/notification-preferences body: every field is required. */
export interface NotificationPreferencesRequest {
  marketingEmails: boolean;
  pushMarketing: boolean;
  pushOrderUpdates: boolean;
  smsOrderUpdates: boolean;
}
