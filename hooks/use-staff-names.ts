'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { userRoleLabel } from '../lib/admin-users';
import { errorStatus } from '../lib/issues';
import { adminUserService } from '../services/admin/admin-user.service';

/**
 * Resolves staff user ids (e.g. an issue's `decidedBy`) to people via
 * GET /api/v1/admin/users/{userId}. Each id is fetched at most once per page
 * session. Ids that can't be resolved (403 for roles without user access, 404 for
 * removed staff) become a neutral fallback, so the raw id is never shown.
 */
export interface StaffIdentity {
  name: string;
  /** Email, or the role when there is no separate email to show. */
  detail: string | null;
}

export const STAFF_NAME_FALLBACK = 'Unknown Staff';

/** Values the API sends in these fields when no person was involved. */
const NON_PERSON: Record<string, string> = { system: 'System', paypal: 'PayPal' };

const cache = new Map<string, StaffIdentity | null>();
/** Lookups that failed for a passing reason (network, 5xx): tried again on the next screen. */
const failed = new Set<string>();
const pending = new Map<string, Promise<void>>();

/** Values that already say who it was, without asking the API. */
function readable(value: string): StaffIdentity | null {
  const system = NON_PERSON[value.toLowerCase()];
  if (system) return { name: system, detail: null };
  return value.includes('@') ? { name: value, detail: null } : null;
}

function lookup(userId: string, token: string): Promise<void> {
  const existing = pending.get(userId);
  if (existing) return existing;
  const request = adminUserService.getById(userId, token)
    .then((user) => {
      const fullName = user?.fullName?.trim();
      const email = user?.email?.trim();
      const name = fullName || email;
      const role = user?.roles?.length ? user.roles.map(userRoleLabel).join(', ') : null;
      cache.set(userId, name ? { name, detail: (fullName && email) || role } : null);
      failed.delete(userId);
    })
    .catch((error: unknown) => {
      const status = errorStatus(error);
      if (status === 403 || status === 404) cache.set(userId, null);
      else failed.add(userId);
    })
    .finally(() => { pending.delete(userId); });
  pending.set(userId, request);
  return request;
}

/** Returns a resolver giving the person behind an id, or null while it is loading. */
export function useStaff(ids: Array<string | null | undefined>) {
  const { accessToken, profile } = useAuth();
  const key = useMemo(
    () => Array.from(new Set(ids.map((id) => id?.trim()).filter((id): id is string => Boolean(id)))).sort().join('|'),
    [ids],
  );
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (!key || !accessToken) return;
    let active = true;
    const missing = key.split('|').filter((id) => !cache.has(id) && !readable(id));
    if (!missing.length) return;
    void Promise.all(missing.map((id) => lookup(id, accessToken))).then(() => {
      if (active) setVersion((value) => value + 1);
    });
    return () => { active = false; };
  }, [key, accessToken]);

  const selfId = profile?.id != null ? String(profile.id) : '';
  const selfName = profile?.fullName?.trim() || '';

  return (rawId?: string | null, fallback = STAFF_NAME_FALLBACK): StaffIdentity | null => {
    const id = rawId?.trim();
    if (!id) return null;
    const known = readable(id) ?? cache.get(id);
    if (known) return known;
    if (selfId && id === selfId && selfName) return { name: selfName, detail: profile?.email?.trim() || null };
    if (cache.has(id) || failed.has(id)) return { name: fallback, detail: null };
    return null; // still loading
  };
}

/** Same as useStaff, for places that only need the name. */
export function useStaffNames(ids: Array<string | null | undefined>) {
  const staff = useStaff(ids);
  return (id?: string | null): string | null => staff(id)?.name ?? null;
}
