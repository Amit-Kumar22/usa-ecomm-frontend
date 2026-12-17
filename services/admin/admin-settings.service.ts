import { apiFetch } from '../../lib/api';
import type { StoreSettings, StoreSettingsUpdateRequest } from '../../types/store.types';

export async function getStoreSettings(token?: string | null): Promise<StoreSettings> {
  return apiFetch<StoreSettings>(
    '/api/v1/admin/store-settings',
    { cache: 'no-store' },
    token ?? undefined,
  );
}

export async function updateStoreSettings(
  data: StoreSettingsUpdateRequest,
  token?: string | null,
): Promise<StoreSettings> {
  return apiFetch<StoreSettings>(
    '/api/v1/admin/store-settings',
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
    token ?? undefined,
  );
}

export const adminSettingsService = {
  getStoreSettings,
  updateStoreSettings,
};
