/** GET/PUT /api/v1/admin/company-settings response (OpenAPI schema CompanySettings). Null fields are omitted. */
export interface CompanySettings {
  /** False until an admin saves the settings; no documents can be made until then. */
  configured: boolean;
  legalName?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  email?: string | null;
  phone?: string | null;
  gstin?: string | null;
  iec?: string | null;
  fssaiLicenseNo?: string | null;
  fdaRegistrationNo?: string | null;
  /** Request field names still needed for customs documents, e.g. ["iec"]. */
  missingForExport?: string[] | null;
  updatedAt?: string | null;
}

/** PUT /api/v1/admin/company-settings body (OpenAPI schema CompanySettingsRequest). */
export interface CompanySettingsRequest {
  legalName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  /** Two capital letters, e.g. IN. */
  countryCode: string;
  email: string;
  /** E.164, e.g. +916122345678. */
  phone: string;
  /** "" or 15-character GSTIN. */
  gstin: string;
  /** "" or 10 capital letters/digits. */
  iec: string;
  /** "" or 14 digits. */
  fssaiLicenseNo: string;
  /** "" or 11 digits. */
  fdaRegistrationNo: string;
}
