const ACCESS_KEY = 'bb_access_token';
const REFRESH_KEY = 'bb_refresh_token';

export const tokenStorage = {
  getAccess(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACCESS_KEY);
  },
  getRefresh(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(REFRESH_KEY);
  },
  set(tokens: { accessToken?: string | null; refreshToken?: string | null }) {
    if (typeof window === 'undefined') return;
    if (tokens.accessToken) localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    else if (tokens.accessToken === null) localStorage.removeItem(ACCESS_KEY);
    if (tokens.refreshToken) localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    else if (tokens.refreshToken === null) localStorage.removeItem(REFRESH_KEY);
  },
  clear() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};