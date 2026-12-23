'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminUserService } from '../services/admin/admin-user.service';

/**
 * Resolves staff user ids (e.g. an issue's `decidedBy`) to display names via
 * GET /api/v1/admin/users/{userId}. Each id is fetched at most once per page
 * session; failures (403 for roles without user access, 404 for removed staff)
 * resolve to null so callers can show a neutral fallback instead of the raw id.
 */
const nameCache = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>();

function lookup(userId: string, token: string): Promise<string | null> {
  if (nameCache.has(userId)) return Promise.resolve(nameCache.get(userId) ?? null);
  const existing = pending.get(userId);
  if (existing) return existing;
  const request = adminUserService.getById(userId, token)
    .then((user) => {
      const name = user?.fullName?.trim() || user?.email?.trim() || null;
      nameCache.set(userId, name);
      return name;
    })
    .catch(() => {
      nameCache.set(userId, null);
      return null;
    })
    .finally(() => pending.delete(userId));
  pending.set(userId, request);
  return request;
}

export const STAFF_NAME_FALLBACK = 'Staff member';

export function useStaffNames(ids: Array<string | null | undefined>) {
  const { accessToken, profile } = useAuth();
  const key = useMemo(
    () => Array.from(new Set(ids.filter((id): id is string => Boolean(id?.trim())))).sort().join('|'),
    [ids],
  );
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (!key || !accessToken) return;
    let active = true;
    const missing = key.split('|').filter((id) => !nameCache.has(id));
    if (!missing.length) return;
    void Promise.all(missing.map((id) => lookup(id, accessToken))).then(() => {
      if (active) setVersion((value) => value + 1);
    });
    return () => { active = false; };
  }, [key, accessToken]);

  const selfId = profile?.id != null ? String(profile.id) : '';
  const selfName = profile?.fullName?.trim() || '';

  return (id?: string | null): string | null => {
    if (!id) return null;
    if (selfId && id === selfId && selfName) return selfName;
    if (nameCache.has(id)) return nameCache.get(id) || STAFF_NAME_FALLBACK;
    return null; // still loading
  };
}
