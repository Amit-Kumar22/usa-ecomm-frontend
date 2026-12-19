import { isStaffRole, normalizeAuthResponse } from './authHelpers';

/** Admin panel and customer sessions are stored separately and never share tokens. */
export type SessionScope = 'admin' | 'customer';

export const SESSION_KEYS = {
  customer: { access: 'bb_access_token', refresh: 'bb_refresh_token', user: 'bb_user' },
  admin: { access: 'bb_admin_access_token', refresh: 'bb_admin_refresh_token', user: 'bb_admin_user' },
} as const;

// The session this tab is using. Every read and write below goes to this scope.
let activeScope: SessionScope = 'customer';

function hasSession(scope: SessionScope): boolean {
  const keys = SESSION_KEYS[scope];
  return Boolean(localStorage.getItem(keys.access) || localStorage.getItem(keys.refresh));
}

/** An admin session takes precedence: the storefront stays closed until it is signed out. */
function storedScope(): SessionScope {
  return hasSession('admin') ? 'admin' : 'customer';
}

function clearScope(scope: SessionScope) {
  Object.values(SESSION_KEYS[scope]).forEach((key) => localStorage.removeItem(key));
}

function parseUser(raw: string | null): any | null {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

/** Staff sessions saved before the scopes were split sit under the customer keys; move them. */
function migrateLegacyStaffSession() {
  const from = SESSION_KEYS.customer;
  const to = SESSION_KEYS.admin;
  const access = localStorage.getItem(from.access);
  const role = normalizeAuthResponse({ accessToken: access })?.user.role
    ?? parseUser(localStorage.getItem(from.user))?.role;
  if (!isStaffRole(role)) return;
  if (!hasSession('admin')) {
    (['access', 'refresh', 'user'] as const).forEach((name) => {
      const value = localStorage.getItem(from[name]);
      if (value) localStorage.setItem(to[name], value);
    });
  }
  clearScope('customer');
}

export const tokenStorage = {
  /** Picks the session this tab should use. Call once on load, before reading tokens. */
  init() {
    if (typeof window === 'undefined') return;
    migrateLegacyStaffSession();
    activeScope = storedScope();
  },
  getScope(): SessionScope {
    return activeScope;
  },
  setScope(scope: SessionScope) {
    activeScope = scope;
  },
  /** True when another tab signed in or out and this tab's session is no longer the right one. */
  isOutOfSync(signedIn: boolean): boolean {
    if (typeof window === 'undefined') return false;
    return storedScope() !== activeScope || (signedIn && !hasSession(activeScope));
  },
  getAccess(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(SESSION_KEYS[activeScope].access);
  },
  getRefresh(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(SESSION_KEYS[activeScope].refresh);
  },
  getUser(): any | null {
    if (typeof window === 'undefined') return null;
    return parseUser(localStorage.getItem(SESSION_KEYS[activeScope].user));
  },
  set(tokens: { accessToken?: string | null; refreshToken?: string | null; user?: any }) {
    if (typeof window === 'undefined') return;
    const keys = SESSION_KEYS[activeScope];
    if (tokens.accessToken) localStorage.setItem(keys.access, tokens.accessToken);
    else if (tokens.accessToken === null) localStorage.removeItem(keys.access);
    if (tokens.refreshToken) localStorage.setItem(keys.refresh, tokens.refreshToken);
    else if (tokens.refreshToken === null) localStorage.removeItem(keys.refresh);
    if (tokens.user) localStorage.setItem(keys.user, JSON.stringify(tokens.user));
  },
  setUser(user: any) {
    if (typeof window === 'undefined') return;
    const key = SESSION_KEYS[activeScope].user;
    if (user) localStorage.setItem(key, JSON.stringify(user));
    else localStorage.removeItem(key);
  },
  /** Clears one session (this tab's by default) and leaves the other one alone. */
  clear(scope: SessionScope = activeScope) {
    if (typeof window === 'undefined') return;
    clearScope(scope);
  },
};
