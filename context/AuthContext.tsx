'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '../services/auth.service';
import { accountService } from '../services/account.service';
import { tokenStorage } from '../lib/tokenStorage';
import { getCartToken } from '../lib/cartStorage';
import { safeRedirectPath } from '../lib/safeRedirect';
import { normalizeAuthResponse, isAdminRole, isStaffRole, isSuperAdminRole, isWarehouseRole } from '../lib/authHelpers';
import type { AuthSession, AuthUser, LoginRequest, RegisterRequest, PendingAction } from '../types/auth.types';
import type { CustomerProfile } from '../types/customer-profile.types';

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isSuperAdmin: boolean;
  isAccountBlocked: boolean;
  loading: boolean;
  profile: CustomerProfile | null;
  profileLoading: boolean;
  authModalOpen: boolean;
  openAuthModal: (pending?: PendingAction) => void;
  closeAuthModal: () => void;
  /** redirectTo: a same-site path a customer returns to after signing in (default "/"). */
  login: (data: LoginRequest, options?: { redirectTo?: string | null }) => Promise<AuthSession | null>;
  register: (data: RegisterRequest) => Promise<unknown>;
  verifyEmail: (email: string, code: string) => Promise<AuthSession | null>;
  logout: () => void;
  logoutAll: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthSession | null>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  resendOtp: (email: string) => Promise<void>;
  googleLogin: (idToken: string) => Promise<AuthSession | null>;
  refreshSession: () => Promise<string | null>;
  requireAuth: (action: () => void | Promise<void>) => void;
  fetchProfile: () => Promise<void>;
  updateProfile: (data: { fullName: string; phone: string }) => Promise<CustomerProfile | null>;
  deleteAccount: (currentPassword: string) => Promise<void>;
  updateMarketingConsent: (optIn: boolean) => Promise<boolean | null>;
}

function staffLandingPath(role: unknown): string | null {
  if (isAdminRole(role)) return '/admin/dashboard';
  if (isWarehouseRole(role)) return '/admin/warehouse';
  if (isStaffRole(role)) return '/admin/orders';
  return null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const pendingActionRef = useRef<PendingAction | null>(null);
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);
  const loginSubmittingRef = useRef(false);
  const initializedRef = useRef(false);
  const [initialized, setInitialized] = useState(false);
  const router = useRouter();

  const applySession = useCallback((session: AuthSession | null) => {
    if (!session) return;
    setUser(session.user);
    setAccessToken(session.tokens.accessToken);
    if (session.tokens.refreshToken) setRefreshToken(session.tokens.refreshToken);
    tokenStorage.set({ accessToken: session.tokens.accessToken, refreshToken: session.tokens.refreshToken ?? undefined, user: session.user });
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    setProfile(null);
    tokenStorage.clear();
  }, []);

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    const rt = refreshToken ?? tokenStorage.getRefresh();
    if (!rt) { clearSession(); return null; }
    const fallbackUser = user ?? tokenStorage.getUser();
    const p = (async () => {
      try {
        const raw = await authService.refresh({ refreshToken: rt });
        const session = normalizeAuthResponse(raw, fallbackUser ? {
          id: fallbackUser.id,
          email: fallbackUser.email,
          fullName: fallbackUser.fullName,
          name: fallbackUser.name,
          phone: fallbackUser.phone,
          role: fallbackUser.role,
          permissions: fallbackUser.permissions,
        } : undefined);
        if (!session) { clearSession(); return null; }
        applySession(session);
        return session.tokens.accessToken;
      } catch {
        clearSession();
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();
    refreshPromiseRef.current = p;
    return p;
  }, [refreshToken, user, applySession, clearSession]);

  useEffect(() => {
    const at = tokenStorage.getAccess();
    const rt = tokenStorage.getRefresh();
    const storedUser = tokenStorage.getUser();
    if (at) setAccessToken(at);
    if (rt) setRefreshToken(rt);
    if (storedUser) {
      setUser(storedUser);
    } else if (at) {
      const session = normalizeAuthResponse({ accessToken: at });
      if (session?.user) {
        setUser(session.user);
        tokenStorage.setUser(session.user);
      }
    }
    if (rt) {
      refreshSession().finally(() => {
        setLoading(false);
        if (!initializedRef.current) {
          initializedRef.current = true;
          setInitialized(true);
        }
      });
    } else {
      setLoading(false);
      if (!initializedRef.current) {
        initializedRef.current = true;
        setInitialized(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runPending = useCallback(async () => {
    if (pendingActionRef.current) {
      const pa = pendingActionRef.current;
      pendingActionRef.current = null;
      setAuthModalOpen(false);
      try { await pa.run(); } catch { /* ignore */ }
    } else {
      setAuthModalOpen(false);
    }
  }, []);

  const login = useCallback(async (data: LoginRequest, options?: { redirectTo?: string | null }) => {
    if (loginSubmittingRef.current) {
      return null;
    }
    loginSubmittingRef.current = true;
    try {
      const raw = await authService.login(data, getCartToken());
      const session = normalizeAuthResponse(raw, { email: data.email });
      if (!session) throw new Error('Invalid login response');

      const role = session.user.role;
      if (!role || (role !== 'CUSTOMER' && !isAdminRole(role) && !isSuperAdminRole(role))) {
        throw new Error('Unauthorized role. Please contact support.');
      }

      const hadPending = !!pendingActionRef.current;
      applySession(session);
      await runPending();

      if (isAdminRole(role) || isSuperAdminRole(role)) {
        router.push('/admin/dashboard');
      } else {
        router.push(safeRedirectPath(options?.redirectTo) ?? '/');
      }
      return session;
    } catch (err) {
      throw err;
    } finally {
      loginSubmittingRef.current = false;
    }
  }, [applySession, runPending, router]);

  const register = useCallback(async (data: RegisterRequest) => {
    return authService.register(data);
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const raw = await authService.verifyEmail({ email, code }, getCartToken());
    const session = normalizeAuthResponse(raw, { email });
    if (session) {
      const hadPending = !!pendingActionRef.current;
      applySession(session);
      await runPending();
      const landing = staffLandingPath(session.user.role);
      if (landing) router.push(landing);
      else if (!hadPending) router.push('/account');
    }
    return session;
  }, [applySession, runPending, router]);

  const logout = useCallback(() => {
    clearSession();
    window.location.replace('/');
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try { await authService.logoutAll(accessToken); } catch { /* ignore */ }
    clearSession();
    window.location.replace('/');
  }, [accessToken, clearSession]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const raw = await authService.changePassword({ currentPassword, newPassword }, accessToken);
    const session = normalizeAuthResponse(raw);
    if (session) applySession(session);
    return session;
  }, [accessToken, applySession]);

  const forgotPassword = useCallback(async (email: string) => {
    await authService.forgotPassword({ email });
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    await authService.resetPassword({ token, newPassword });
  }, []);

  const resendOtp = useCallback(async (email: string) => {
    await authService.resendOtp({ email });
  }, []);

  const googleLogin = useCallback(async (idToken: string) => {
    const raw = await authService.google({ idToken }, getCartToken());
    const session = normalizeAuthResponse(raw);
    if (session) {
      const hadPending = !!pendingActionRef.current;
      applySession(session);
      await runPending();
      const landing = staffLandingPath(session.user.role);
      if (landing) router.push(landing);
      else if (!hadPending) router.push('/account');
    }
    return session;
  }, [applySession, runPending, router]);

  const mergeProfileIntoUser = useCallback((p: CustomerProfile) => {
    setUser((prev) => prev ? { ...prev, fullName: p.fullName, email: p.email, phone: p.phone ?? undefined } : prev);
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!accessToken) return;
    setProfileLoading(true);
    try {
      const p = await accountService.me(accessToken);
      setProfile(p);
      mergeProfileIntoUser(p);
      tokenStorage.setUser({ ...(tokenStorage.getUser() || {}), ...p, fullName: p.fullName, email: p.email, phone: p.phone });
    } catch {
      // Profile fetch is best-effort; navbar falls back to token user data.
    } finally {
      setProfileLoading(false);
    }
  }, [accessToken, mergeProfileIntoUser]);

  const updateProfile = useCallback(async (data: { fullName: string; phone: string }) => {
    if (!accessToken) return null;
    const updated = await accountService.updateMe(data, accessToken);
    setProfile(updated);
    mergeProfileIntoUser(updated);
    tokenStorage.setUser({ ...(tokenStorage.getUser() || {}), ...updated, fullName: updated.fullName, email: updated.email, phone: updated.phone });
    return updated;
  }, [accessToken, mergeProfileIntoUser]);

  const deleteAccount = useCallback(async (currentPassword: string) => {
    if (!accessToken) throw new Error('Not authenticated.');
    await accountService.accountDeletion({ currentPassword }, accessToken);
    clearSession();
    router.push('/');
  }, [accessToken, clearSession, router]);

  const updateMarketingConsent = useCallback(async (optIn: boolean) => {
    if (!accessToken) return null;
    const res = await accountService.marketingConsent({ optIn }, accessToken);
    const consent = Boolean(res?.marketingConsent ?? res?.optIn ?? optIn);
    setProfile((prev) => prev ? { ...prev, marketingConsent: consent } : null);
    mergeProfileIntoUser({ ...(profile || {}), marketingConsent: consent } as CustomerProfile);
    return consent;
  }, [accessToken, mergeProfileIntoUser, profile]);

  const openAuthModal = useCallback((pending?: PendingAction) => {
    if (pending) pendingActionRef.current = pending;
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    pendingActionRef.current = null;
    setAuthModalOpen(false);
  }, []);

  const requireAuth = useCallback((action: () => void | Promise<void>) => {
    if (user || accessToken) {
      try { void action(); } catch { /* ignore */ }
    } else {
      openAuthModal({ run: action });
    }
  }, [user, accessToken, openAuthModal]);

  const isAccountBlocked = user?.accountStatus === 'BLOCKED' || user?.accountStatus === 'blocked';

  const value = useMemo<AuthContextValue>(() => ({
    user, accessToken, refreshToken,
    isAuthenticated: !!user || !!accessToken,
    isAdmin: isAdminRole(user?.role),
    isStaff: isStaffRole(user?.role),
    isSuperAdmin: isSuperAdminRole(user?.role),
    isAccountBlocked,
    loading, authModalOpen, openAuthModal, closeAuthModal,
    login, register, verifyEmail, logout, logoutAll, changePassword,
    forgotPassword, resetPassword, resendOtp, googleLogin, refreshSession, requireAuth,
    profile, profileLoading,
    fetchProfile, updateProfile, deleteAccount, updateMarketingConsent,
  }), [user, accessToken, refreshToken, loading, authModalOpen, openAuthModal, closeAuthModal,
    login, register, verifyEmail, logout, logoutAll, changePassword, forgotPassword,
    resetPassword, resendOtp, googleLogin, refreshSession, requireAuth,
    profile, profileLoading, fetchProfile, updateProfile, deleteAccount, updateMarketingConsent, isAccountBlocked]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
