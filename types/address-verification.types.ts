/** GET/PUT /api/v1/admin/address-verification/settings response. */
export interface AddressVerificationSettings {
  /** Addresses are checked right now: enabled and configured. */
  active?: boolean;
  enabled?: boolean;
  /** "USPS" or "Smarty"; empty when the server has no credentials. */
  provider?: string | null;
  providerApiUrl?: string | null;
  /** The server has credentials for a service. */
  providerConfigured?: boolean;
  requireDeliverable?: boolean;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

/** PUT body: the API requires both fields. */
export interface AddressVerificationSettingsRequest {
  enabled: boolean;
  requireDeliverable: boolean;
}

/** POST /api/v1/admin/address-verification/test response. */
export interface AddressVerificationTestResult {
  ok?: boolean;
  message?: string | null;
}
