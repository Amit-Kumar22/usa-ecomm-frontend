/**
 * Returns `value` when it is a same-site path ("/products/x?y=1"), otherwise null,
 * so a ?redirect= parameter can never send the customer to another origin.
 */
export function safeRedirectPath(value?: string | null): string | null {
  if (!value) return null;
  const path = value.trim();
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return null;
  if (/[\u0000-\u001f]/.test(path)) return null;
  // Never bounce back into the auth pages themselves.
  if (/^\/(admin\/login|login|register)(\/|\?|#|$)/.test(path)) return null;
  return path;
}

/** The login URL that returns the user to `returnTo` after signing in. */
export function loginUrlWithRedirect(returnTo: string): string {
  const safe = safeRedirectPath(returnTo);
  return safe ? `/login?redirect=${encodeURIComponent(safe)}` : '/login';
}
