const ACCESS_KEY = 'bb_access_token';
const REFRESH_KEY = 'bb_refresh_token';
const USER_KEY = 'bb_user';

export const tokenStorage = {
  getAccess(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACCESS_KEY);
  },
  getRefresh(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(REFRESH_KEY);
  },
  getUser(): any | null {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  },
  set(tokens: { accessToken?: string | null; refreshToken?: string | null; user?: any }) {
    if (typeof window === 'undefined') return;
    if (tokens.accessToken) localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    else if (tokens.accessToken === null) localStorage.removeItem(ACCESS_KEY);
    if (tokens.refreshToken) localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    else if (tokens.refreshToken === null) localStorage.removeItem(REFRESH_KEY);
    if (tokens.user) localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
  },
  setUser(user: any) {
    if (typeof window === 'undefined') return;
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  },
  clear() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  },
};
