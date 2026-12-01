import type { AuthSession, AuthUser } from '../types/auth.types';

function pick(obj: any, keys: string[]): any {
  if (!obj) return undefined;
  for (const k of keys) if (obj[k] !== undefined) return obj[k];
  return undefined;
}

function readTokenClaims(token: string): Record<string, unknown> | null {
  const payload = token.split('.')[1];
  if (!payload || typeof atob !== 'function') return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === 'object' && !Array.isArray(claims)
      ? claims as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export function normalizeAuthResponse(raw: any, fallbackUser?: Partial<AuthUser>): AuthSession | null {
  if (!raw) return null;
  const root = raw.data ?? raw.result ?? raw;
  const tokensRoot = root.tokens ?? root.token ?? root;
  const accessToken = pick(tokensRoot, ['accessToken', 'access_token', 'token', 'jwt']);
  const refreshToken = pick(tokensRoot, ['refreshToken', 'refresh_token']);
  const expiresIn = pick(tokensRoot, ['expiresIn', 'expires_in']);
  if (!accessToken) return null;
  const claims = readTokenClaims(accessToken);
  const userRaw = root.user ?? root.profile ?? root.account ?? {};
  const user: AuthUser = {
    id: pick(userRaw, ['id', 'userId', 'uuid']) ?? pick(claims, ['id', 'userId', 'uuid', 'sub']),
    email: pick(userRaw, ['email', 'username']) ?? pick(claims, ['email', 'username']) ?? fallbackUser?.email ?? '',
    fullName: pick(userRaw, ['fullName', 'full_name', 'name', 'displayName']) ?? fallbackUser?.fullName,
    name: pick(userRaw, ['name', 'fullName']) ?? fallbackUser?.name,
    phone: pick(userRaw, ['phone', 'phoneNumber']) ?? fallbackUser?.phone,
    role: pick(userRaw, ['role', 'userRole', 'authority', 'authorities', 'roles', 'type'])
      ?? pick(claims, ['role', 'userRole', 'authority', 'authorities', 'roles', 'type'])
      ?? fallbackUser?.role
      ?? 'CUSTOMER',
    permissions: pick(userRaw, ['permissions', 'authorities', 'scopes'])
      ?? pick(claims, ['permissions', 'authorities', 'scopes']),
  };
  if (!user.email) return null;
  return { user, tokens: { accessToken, refreshToken, expiresIn } };
}

export function isAdminRole(role: unknown): boolean {
  const r = String(role ?? '').toUpperCase();
  return r === 'ADMIN' || r === 'ROLE_ADMIN' || r.includes('ADMIN');
}

export function normalizeRole(role: unknown): string {
  return String(role ?? 'CUSTOMER').toUpperCase().replace(/^ROLE_/, '');
}