export type UserRole = 'CUSTOMER' | 'ADMIN' | string;

export interface AuthUser {
  id?: string | number;
  email: string;
  fullName?: string;
  name?: string;
  phone?: string;
  role?: UserRole;
  permissions?: string[];
  [key: string]: unknown;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  fullName: string;
  marketingOptIn: boolean;
  password: string;
  phone: string;
}

export interface VerifyEmailRequest {
  code: string;
  email: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  newPassword: string;
  token: string;
}

export interface ResendOtpRequest {
  email: string;
}

export interface GoogleAuthRequest {
  idToken: string;
}

export interface ChangePasswordRequest {
  /** Required when the account already has a password; omitted to set a first password. */
  currentPassword?: string;
  newPassword: string;
}

/** POST /api/v1/auth/email-code: guest checkout sign-in code. */
export interface EmailCodeRequest {
  email: string;
  /** Used only when the email has no account yet. */
  fullName?: string;
  /** Used only when the email has no account yet. */
  marketingOptIn?: boolean;
}

export interface PendingAction {
  run: () => void | Promise<void>;
}