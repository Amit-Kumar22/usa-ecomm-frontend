import { apiFetch } from '../../lib/api';
import type { StoreSettings, StoreSettingsUpdateRequest } from '../../types/store.types';
import type { CompanySettings, CompanySettingsRequest } from '../../types/company.types';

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

const COMPANY_SETTINGS_PATH = '/api/v1/admin/company-settings';

/** 200 with the settings, or configured=false when none were saved yet. */
export async function getCompanySettings(token?: string | null): Promise<CompanySettings> {
  return apiFetch<CompanySettings>(COMPANY_SETTINGS_PATH, { cache: 'no-store' }, token ?? undefined);
}

/** Creates or replaces the settings. Documents that were already made do not change. */
export async function updateCompanySettings(
  data: CompanySettingsRequest,
  token?: string | null,
): Promise<CompanySettings> {
  return apiFetch<CompanySettings>(
    COMPANY_SETTINGS_PATH,
    { method: 'PUT', body: JSON.stringify(data) },
    token ?? undefined,
  );
}

export const adminSettingsService = {
  getStoreSettings,
  updateStoreSettings,
  getCompanySettings,
  updateCompanySettings,
};
