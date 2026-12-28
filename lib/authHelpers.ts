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

/** False when the token has expired, is about to, or does not say when it expires. */
export function isAccessTokenFresh(token: string | null): boolean {
  const exp = token ? readTokenClaims(token)?.exp : undefined;
  return typeof exp === 'number' && exp * 1000 - Date.now() > 30_000;
}

/** The highest role when the backend sends a list, as strings or { authority } objects. */
function pickRole(raw: unknown): string | undefined {
  const roles = (Array.isArray(raw) ? raw : [raw])
    .map((entry) => (entry && typeof entry === 'object'
      ? pick(entry, ['authority', 'role', 'name', 'code'])
      : entry))
    .filter((entry): entry is string => typeof entry === 'string' && entry.length > 0);
  return roles.find(isSuperAdminRole) ?? roles.find(isAdminRole) ?? roles.find(isStaffRole) ?? roles[0];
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
  const rawRole =
    pick(userRaw, ['role', 'userRole', 'authority', 'authorities', 'roles', 'type']) ??
    pick(claims, ['role', 'userRole', 'authority', 'authorities', 'roles', 'type']) ??
    fallbackUser?.role;
  const role = pickRole(rawRole);
  const user: AuthUser = {
    id: pick(userRaw, ['id', 'userId', 'uuid']) ?? pick(claims, ['id', 'userId', 'uuid', 'sub']) ?? fallbackUser?.id,
    email: pick(userRaw, ['email', 'username']) ?? pick(claims, ['email', 'username']) ?? fallbackUser?.email ?? (pick(claims, ['sub']) as string | undefined) ?? '',
    fullName: pick(userRaw, ['fullName', 'full_name', 'name', 'displayName']) ?? fallbackUser?.fullName,
    name: pick(userRaw, ['name', 'fullName']) ?? fallbackUser?.name,
    phone: pick(userRaw, ['phone', 'phoneNumber']) ?? fallbackUser?.phone,
    role,
    permissions: pick(userRaw, ['permissions', 'authorities', 'scopes'])
      ?? pick(claims, ['permissions', 'authorities', 'scopes'])
      ?? fallbackUser?.permissions,
  };
  return { user, tokens: { accessToken, refreshToken, expiresIn } };
}

export function isAdminRole(role: unknown): boolean {
  return normalizeRole(role) === 'ADMIN' || isSuperAdminRole(role);
}

export function normalizeRole(role: unknown): string {
  return String(role ?? '').toUpperCase().replace(/^ROLE_/, '');
}

export function isSuperAdminRole(role: unknown): boolean {
  const r = normalizeRole(role);
  return r === 'SUPER_ADMIN' || r === 'SUPERADMIN';
}

export function isWarehouseRole(role: unknown): boolean {
  const r = normalizeRole(role);
  return r === 'WAREHOUSE_STAFF' || r === 'WAREHOUSE' || r.includes('WAREHOUSE');
}

export function isSupportRole(role: unknown): boolean {
  return normalizeRole(role).includes('SUPPORT');
}

export function isStaffRole(role: unknown): boolean {
  const r = normalizeRole(role);
  return isAdminRole(r) || isSupportRole(r) || isWarehouseRole(r);
}
