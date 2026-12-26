import { apiFetch } from '../lib/api';
import type {
  ChangePasswordRequest, EmailCodeRequest, ForgotPasswordRequest, GoogleAuthRequest, LoginRequest,
  RegisterRequest, RefreshRequest, ResetPasswordRequest, ResendOtpRequest, VerifyEmailRequest,
} from '../types/auth.types';

export const authService = {
  register: (data: RegisterRequest) => apiFetch('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  verifyEmail: (data: VerifyEmailRequest, cartToken?: string | null) =>
    apiFetch('/api/v1/auth/verify-email', { method: 'POST', body: JSON.stringify(data), headers: cartToken ? { 'X-Cart-Token': cartToken } : undefined }),
  login: (data: LoginRequest, cartToken?: string | null) =>
    apiFetch('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(data), headers: cartToken ? { 'X-Cart-Token': cartToken } : undefined }),
  refresh: (data: RefreshRequest) => apiFetch('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify(data) }),
  forgotPassword: (data: ForgotPasswordRequest) => apiFetch('/api/v1/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data: ResetPasswordRequest) => apiFetch('/api/v1/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  /** Guest checkout: emails a 6-digit sign-in code. Always 202, known email or not. */
  requestEmailCode: (data: EmailCodeRequest) =>
    apiFetch('/api/v1/auth/email-code', { method: 'POST', body: JSON.stringify(data) }),
  /** Guest checkout: signs in with the emailed code; returns tokens like login. */
  verifyEmailCode: (data: VerifyEmailRequest) =>
    apiFetch('/api/v1/auth/email-code/verify', { method: 'POST', body: JSON.stringify(data) }),
  resendOtp: (data: ResendOtpRequest) => apiFetch('/api/v1/auth/resend-otp', { method: 'POST', body: JSON.stringify(data) }),
  google: (data: GoogleAuthRequest, cartToken?: string | null) =>
    apiFetch('/api/v1/auth/google', { method: 'POST', body: JSON.stringify(data), headers: cartToken ? { 'X-Cart-Token': cartToken } : undefined }),
  changePassword: (data: ChangePasswordRequest, token?: string | null) =>
    apiFetch('/api/v1/auth/change-password', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  logoutAll: (token?: string | null) => apiFetch('/api/v1/auth/logout-all', { method: 'POST' }, token ?? undefined),
  // keepalive lets the request finish while the page navigates away.
  logout: (data: RefreshRequest) =>
    apiFetch('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify(data), keepalive: true }),
};