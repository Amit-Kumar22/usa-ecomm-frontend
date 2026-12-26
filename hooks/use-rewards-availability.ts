'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { rewardsService } from '../services/rewards.service';
import { rewardsPageShown } from '../lib/rewards';
import type { MyRewards } from '../types/rewards.types';

/**
 * Whether the My Rewards page should exist for this customer (points or store credit on). One
 * GET /me/rewards per session, shared by the account menu and the page; the page updates it
 * whenever it re-reads the rewards.
 */
let cache: { key: string; shown: boolean } | null = null;
let pending: { key: string; promise: Promise<boolean> } | null = null;
const listeners = new Set<(shown: boolean) => void>();

function sessionKey(userId: unknown, token: string | null | undefined): string {
  return userId != null ? `u:${String(userId)}` : `t:${token ?? ''}`;
}

export function publishRewardsAvailability(userId: unknown, token: string | null | undefined, rewards: MyRewards | null) {
  if (!rewards) return;
  const shown = rewardsPageShown(rewards);
  cache = { key: sessionKey(userId, token), shown };
  listeners.forEach((fn) => fn(shown));
}

/** null while unknown (the menu keeps the link hidden until the API says it is on). */
export function useRewardsAvailability(): boolean | null {
  const { accessToken, user } = useAuth();
  const key = sessionKey(user?.id, accessToken);
  const [shown, setShown] = useState<boolean | null>(() => (cache?.key === key ? cache.shown : null));

  useEffect(() => {
    const onChange = (next: boolean) => setShown(next);
    listeners.add(onChange);
    return () => { listeners.delete(onChange); };
  }, []);

  useEffect(() => {
    if (!accessToken) { setShown(null); return; }
    if (cache?.key === key) { setShown(cache.shown); return; }
    let live = true;
    if (!pending || pending.key !== key) {
      const promise = rewardsService.getMyRewards(accessToken)
        .then((r) => { const s = rewardsPageShown(r); cache = { key, shown: s }; return s; })
        .catch(() => false)
        .finally(() => { if (pending?.promise === promise) pending = null; });
      pending = { key, promise };
    }
    void pending.promise.then((s) => { if (live) setShown(s); });
    return () => { live = false; };
  }, [accessToken, key]);

  return shown;
}
