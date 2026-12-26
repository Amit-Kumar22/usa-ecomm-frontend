'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '../services/auth.service';
import { accountService } from '../services/account.service';
import { cartService } from '../services/cart.service';
import { tokenStorage } from '../lib/tokenStorage';
import { clearCartToken, getCartToken } from '../lib/cartStorage';
import { refreshStoredSession, setSessionExpiredListener } from '../lib/api';
import { postLoginPath, staffLandingPath } from '../lib/areaAccess';
import { safeRedirectPath } from '../lib/safeRedirect';
import { normalizeAuthResponse, isAccessTokenFresh, isAdminRole, isStaffRole, isSuperAdminRole, normalizeRole } from '../lib/authHelpers';
import type { AuthSession, AuthUser, EmailCodeRequest, LoginRequest, RegisterRequest, PendingAction } from '../types/auth.types';
import type { Cart } from '../types/cart.types';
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
  /** Guest checkout: emails a sign-in code (202 whether or not the email is known). */
  requestEmailCode: (data: EmailCodeRequest) => Promise<void>;
  /**
   * Guest checkout: signs in with the emailed code, then moves the guest cart into the
   * account before the session starts. `cart` is the merged cart, or null when there was
   * nothing to merge or the merge must be retried (the cart keeps its retry).
   */
  verifyEmailCode: (email: string, code: string) => Promise<{ session: AuthSession; cart: Cart | null }>;
  /** Sets a first password on a password-less account (no current password). */
  setPassword: (newPassword: string) => Promise<AuthSession | null>;
  googleLogin: (idToken: string, options?: { redirectTo?: string | null }) => Promise<AuthSession | null>;
  refreshSession: () => Promise<string | null>;
  requireAuth: (action: () => void | Promise<void>) => void;
  fetchProfile: () => Promise<void>;
  updateProfile: (data: { fullName: string; phone: string }) => Promise<CustomerProfile | null>;
  deleteAccount: (currentPassword: string) => Promise<void>;
  updateMarketingConsent: (optIn: boolean) => Promise<boolean | null>;
  /** Mirror a marketing consent value already saved on the server (e.g. via notification preferences). */
  syncMarketingConsent: (consent: boolean) => void;
}

/**
 * /me returns the consent as `marketingOptIn` and the password state as `hasPassword`;
 * the account pages read `marketingConsent` and `passwordAvailable`.
 */
function withMarketingConsent(p: CustomerProfile): CustomerProfile {
  const raw = p as CustomerProfile & { marketingOptIn?: boolean };
  const next: CustomerProfile = { ...p, marketingConsent: Boolean(raw.marketingConsent ?? raw.marketingOptIn) };
  if (typeof raw.hasPassword === 'boolean') next.passwordAvailable = raw.hasPassword;
  return next;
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
    // The account's role decides which session this is, not the page it signed in from.
    const scope = isStaffRole(session.user.role) ? 'admin' : 'customer';
    if (scope === 'customer') tokenStorage.clear('admin');
    tokenStorage.setScope(scope);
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

  useEffect(() => {
    setSessionExpiredListener(clearSession);
    return () => setSessionExpiredListener(null);
  }, [clearSession]);

  // Follow sign-ins and sign-outs from other tabs instead of mixing two sessions.
  const signedIn = !!accessToken;
  useEffect(() => {
    const onStorage = () => {
      if (tokenStorage.isOutOfSync(signedIn)) window.location.reload();
    };
    // The Back button can restore a page exactly as it was before sign-out.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onStorage();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [signedIn]);

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    const fallbackUser = user ?? tokenStorage.getUser();
    const p = (async () => {
      try {
        const previousScope = tokenStorage.getScope();
        const result = await refreshStoredSession();
        if (result.status === 'expired') { clearSession(); return null; }
        // Offline or a backend outage is not a sign-out; keep the stored session.
        if (result.status === 'unavailable') return tokenStorage.getAccess();
        if (result.status === 'superseded') {
          setAccessToken(result.accessToken);
          setRefreshToken(tokenStorage.getRefresh());
          return result.accessToken;
        }
        const session = normalizeAuthResponse(result.raw, fallbackUser ? {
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
        // A customer promoted to staff: the old slot holds a spent refresh token.
        if (previousScope === 'customer' && tokenStorage.getScope() === 'admin') tokenStorage.clear('customer');
        return session.tokens.accessToken;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();
    refreshPromiseRef.current = p;
    return p;
  }, [user, applySession, clearSession]);

  useEffect(() => {
    tokenStorage.init();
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
    // Only renew when needed: the refresh token is single use, so leaving the page before
    // the response arrives would lose the session.
    if (rt && !isAccessTokenFresh(at)) {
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

  /** Applies a new session. Shopping actions queued by a guest only resume for customers. */
  const startSession = useCallback(async (session: AuthSession) => {
    if (isStaffRole(session.user.role)) pendingActionRef.current = null;
    applySession(session);
    await runPending();
  }, [applySession, runPending]);

  /** Starts the session and opens the area that belongs to the account's role. */
  const enterByRole = useCallback(async (session: AuthSession, redirectTo?: string | null) => {
    const role = session.user.role;
    if (!role || (normalizeRole(role) !== 'CUSTOMER' && !isAdminRole(role))) {
      throw new Error('Unauthorized role. Please contact support.');
    }
    await startSession(session);
    router.push(postLoginPath(role, safeRedirectPath(redirectTo)));
  }, [startSession, router]);

  const login = useCallback(async (data: LoginRequest, options?: { redirectTo?: string | null }) => {
    if (loginSubmittingRef.current) {
      return null;
    }
    loginSubmittingRef.current = true;
    try {
      // Sending the guest cart token makes the server merge the guest cart into the account
      // (POST /api/v1/cart/merge is then only needed as a retry).
      const guestCartToken = getCartToken();
      const raw = await authService.login(data, guestCartToken);
      const session = normalizeAuthResponse(raw, { email: data.email });
      if (!session) throw new Error('Invalid login response');
      // The server merged the guest cart sent with this request; no second merge is needed.
      if (guestCartToken) clearCartToken();

      await enterByRole(session, options?.redirectTo);
      return session;
    } catch (err) {
      throw err;
    } finally {
      loginSubmittingRef.current = false;
    }
  }, [enterByRole]);

  const register = useCallback(async (data: RegisterRequest) => {
    return authService.register(data);
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const guestCartToken = getCartToken();
    const raw = await authService.verifyEmail({ email, code }, guestCartToken);
    const session = normalizeAuthResponse(raw, { email });
    if (session) {
      // The server merged the guest cart sent with this request; no second merge is needed.
      if (guestCartToken) clearCartToken();
      const hadPending = !!pendingActionRef.current;
      await startSession(session);
      const landing = staffLandingPath(session.user.role);
      if (landing) router.push(landing);
      else if (!hadPending) router.push('/account');
    }
    return session;
  }, [startSession, router]);

  // Full page load: nothing held in memory survives into the next session. State is left alone
  // so route guards don't start a competing redirect.
  const leave = useCallback(() => {
    tokenStorage.clear();
    window.location.replace('/');
  }, []);

  const logout = useCallback(() => {
    const rt = tokenStorage.getRefresh();
    if (rt) authService.logout({ refreshToken: rt }).catch(() => { /* signed out locally either way */ });
    leave();
  }, [leave]);

  const logoutAll = useCallback(async () => {
    try { await authService.logoutAll(accessToken); } catch { /* ignore */ }
    leave();
  }, [accessToken, leave]);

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

  const requestEmailCode = useCallback(async (data: EmailCodeRequest) => {
    const body: EmailCodeRequest = { email: data.email.trim() };
    if (data.fullName && data.fullName.trim()) body.fullName = data.fullName.trim();
    if (typeof data.marketingOptIn === 'boolean') body.marketingOptIn = data.marketingOptIn;
    await authService.requestEmailCode(body);
  }, []);

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    const raw = await authService.verifyEmailCode({ email: email.trim(), code });
    const session = normalizeAuthResponse(raw, { email: email.trim() });
    if (!session) throw new Error('Unable to sign in. Please try again.');
    // Guest checkout is for customer accounts; staff sign in with email and password.
    if (normalizeRole(session.user.role) !== 'CUSTOMER') {
      if (session.tokens.refreshToken) {
        authService.logout({ refreshToken: session.tokens.refreshToken }).catch(() => { /* never stored */ });
      }
      throw new Error('This sign-in option is for customer accounts only. Please sign in with your email and password.');
    }
    // This endpoint does not merge the guest cart, so merge it now, before checkout reads the
    // cart. On failure the token stays and the cart's one retry after sign-in runs instead.
    let cart: Cart | null = null;
    const guestCartToken = getCartToken();
    if (guestCartToken) {
      try {
        cart = await cartService.merge(guestCartToken, session.tokens.accessToken);
        clearCartToken();
      } catch {
        cart = null;
      }
    }
    await startSession(session);
    return { session, cart };
  }, [startSession]);

  const setPassword = useCallback(async (newPassword: string) => {
    // No currentPassword: the account has none (POST /auth/change-password allows that).
    const raw = await authService.changePassword({ newPassword }, accessToken);
    const current = user ?? tokenStorage.getUser();
    const session = normalizeAuthResponse(raw, current ? {
      id: current.id, email: current.email, fullName: current.fullName, name: current.name,
      phone: current.phone, role: current.role, permissions: current.permissions,
    } : undefined);
    // A fresh session for this device; the other sessions were ended by the server.
    if (session) applySession(session);
    setProfile((prev) => (prev ? { ...prev, passwordAvailable: true, hasPassword: true } : prev));
    return session;
  }, [accessToken, applySession, user]);

  const googleLogin = useCallback(async (idToken: string, options?: { redirectTo?: string | null }) => {
    const guestCartToken = getCartToken();
    const raw = await authService.google({ idToken }, guestCartToken);
    const session = normalizeAuthResponse(raw);
    if (!session) throw new Error('Unable to sign in with Google. Please try again.');
    // The server merged the guest cart sent with this request; no second merge is needed.
    if (guestCartToken) clearCartToken();
    // Google sign-in is for customer accounts only; staff sign in with email and password.
    if (normalizeRole(session.user.role) !== 'CUSTOMER') {
      if (session.tokens.refreshToken) {
        authService.logout({ refreshToken: session.tokens.refreshToken }).catch(() => { /* never stored */ });
      }
      throw new Error('Google sign-in is only available for customer accounts. Please sign in with your email and password.');
    }
    await enterByRole(session, options?.redirectTo);
    return session;
  }, [enterByRole]);

  const mergeProfileIntoUser = useCallback((p: CustomerProfile) => {
    setUser((prev) => prev ? { ...prev, fullName: p.fullName, email: p.email, phone: p.phone ?? undefined } : prev);
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!accessToken) return;
    setProfileLoading(true);
    try {
      const p = withMarketingConsent(await accountService.me(accessToken));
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
    const updated = withMarketingConsent(await accountService.updateMe(data, accessToken));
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
    const consent = Boolean(res?.marketingOptIn ?? res?.marketingConsent ?? res?.optIn ?? optIn);
    setProfile((prev) => prev ? { ...prev, marketingConsent: consent } : null);
    mergeProfileIntoUser({ ...(profile || {}), marketingConsent: consent } as CustomerProfile);
    return consent;
  }, [accessToken, mergeProfileIntoUser, profile]);

  const syncMarketingConsent = useCallback((consent: boolean) => {
    setProfile((prev) => (prev && prev.marketingConsent !== consent ? { ...prev, marketingConsent: consent } : prev));
  }, []);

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
    requestEmailCode, verifyEmailCode, setPassword,
    profile, profileLoading,
    fetchProfile, updateProfile, deleteAccount, updateMarketingConsent, syncMarketingConsent,
  }), [user, accessToken, refreshToken, loading, authModalOpen, openAuthModal, closeAuthModal,
    login, register, verifyEmail, logout, logoutAll, changePassword, forgotPassword,
    resetPassword, resendOtp, googleLogin, refreshSession, requireAuth,
    requestEmailCode, verifyEmailCode, setPassword,
    profile, profileLoading, fetchProfile, updateProfile, deleteAccount, updateMarketingConsent, syncMarketingConsent, isAccountBlocked]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
