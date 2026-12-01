const KEY = 'cart_token';

export function getCartToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(KEY);
}

export function setCartToken(token: string | null | undefined) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(KEY, token);
  else localStorage.removeItem(KEY);
}

export function clearCartToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(KEY);
}
