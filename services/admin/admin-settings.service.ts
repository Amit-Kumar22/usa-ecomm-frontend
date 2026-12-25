import { apiFetch } from '../../lib/api';
import type { StoreSettings, StoreSettingsUpdateRequest } from '../../types/store.types';
import type { CompanySettings, CompanySettingsRequest } from '../../types/company.types';
import type {
  AddressVerificationSettings,
  AddressVerificationSettingsRequest,
  AddressVerificationTestResult,
} from '../../types/address-verification.types';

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

const ADDRESS_VERIFICATION_PATH = '/api/v1/admin/address-verification';

export async function getAddressVerificationSettings(token?: string | null): Promise<AddressVerificationSettings> {
  return apiFetch<AddressVerificationSettings>(
    `${ADDRESS_VERIFICATION_PATH}/settings`,
    { cache: 'no-store' },
    token ?? undefined,
  );
}

/** The API takes exactly these two fields; there is no provider field. */
export async function updateAddressVerificationSettings(
  data: AddressVerificationSettingsRequest,
  token?: string | null,
): Promise<AddressVerificationSettings> {
  return apiFetch<AddressVerificationSettings>(
    `${ADDRESS_VERIFICATION_PATH}/settings`,
    {
      method: 'PUT',
      body: JSON.stringify({ enabled: data.enabled, requireDeliverable: data.requireDeliverable }),
    },
    token ?? undefined,
  );
}

/** Looks up ZIP 10001 with the provider configured on the server. No body. */
export async function testAddressVerification(token?: string | null): Promise<AddressVerificationTestResult> {
  return apiFetch<AddressVerificationTestResult>(
    `${ADDRESS_VERIFICATION_PATH}/test`,
    { method: 'POST' },
    token ?? undefined,
  );
}

export const adminSettingsService = {
  getStoreSettings,
  updateStoreSettings,
  getCompanySettings,
  updateCompanySettings,
  getAddressVerificationSettings,
  updateAddressVerificationSettings,
  testAddressVerification,
};
