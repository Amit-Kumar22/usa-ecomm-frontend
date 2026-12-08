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
  passwordAvailable: boolean;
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
