import { apiFetch } from '../lib/api';
import type {
  CustomerProfile,
  AccountDeletionRequest,
  MarketingConsentRequest,
  NotificationPreferences,
  NotificationPreferencesRequest,
  UpdateProfileRequest,
} from '../types/customer-profile.types';

export const accountService = {
  profile: (token?: string | null) => apiFetch('/api/v1/account/profile', {}, token ?? undefined),
  updateProfile: (data: unknown, token?: string | null) => apiFetch('/api/v1/account/profile', { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  addresses: (token?: string | null) => apiFetch('/api/v1/account/addresses', {}, token ?? undefined),
  createAddress: (data: unknown, token?: string | null) => apiFetch('/api/v1/account/addresses', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  updateAddress: (id: string | number, data: unknown, token?: string | null) => apiFetch(`/api/v1/account/addresses/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  deleteAddress: (id: string | number, token?: string | null) => apiFetch(`/api/v1/account/addresses/${id}`, { method: 'DELETE' }, token ?? undefined),

  me: (token?: string | null) => apiFetch<CustomerProfile>('/api/v1/me', {}, token ?? undefined),
  updateMe: (data: UpdateProfileRequest, token?: string | null) =>
    apiFetch<CustomerProfile>('/api/v1/me', { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  accountDeletion: (data: AccountDeletionRequest, token?: string | null) =>
    apiFetch<{ message?: string }>('/api/v1/me/account-deletion', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  marketingConsent: (data: MarketingConsentRequest, token?: string | null) =>
    // Returns the updated UserProfile (marketingOptIn).
    apiFetch<{ marketingOptIn?: boolean; marketingConsent?: boolean; optIn?: boolean; message?: string }>('/api/v1/me/marketing-consent', { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),

  notificationPreferences: (token?: string | null) =>
    apiFetch<NotificationPreferences>('/api/v1/me/notification-preferences', { cache: 'no-store' }, token ?? undefined),
  /** Send every field; the server timestamps consent changes. */
  updateNotificationPreferences: (data: NotificationPreferencesRequest, token?: string | null) =>
    apiFetch<NotificationPreferences>(
      '/api/v1/me/notification-preferences',
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),
};
