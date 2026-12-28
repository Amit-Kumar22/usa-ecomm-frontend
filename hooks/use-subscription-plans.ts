'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { subscriptionService } from '../services/subscription.service';
import { subscriptionError } from '../lib/subscriptions';
import type { SubscriptionPlan } from '../types/subscription.types';

/**
 * One copy of GET /public/subscription-plans for the header, footer, homepage and plans page.
 * Asked again when a page opens and the copy is over a minute old.
 */
const STALE_MS = 60_000;

interface PlansState { plans: SubscriptionPlan[]; loaded: boolean; error: string }

const INITIAL: PlansState = { plans: [], loaded: false, error: '' };
let state = INITIAL;
let readAt = 0;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: PlansState) {
  state = next;
  listeners.forEach((fn) => fn());
}

function load(force = false): Promise<void> {
  if (pending) return pending;
  if (!force && Date.now() - readAt < STALE_MS) return Promise.resolve();
  if (state.error) set({ ...state, error: '' });
  readAt = Date.now();
  pending = subscriptionService.getSubscriptionPlans()
    .then((plans) => set({ plans, loaded: true, error: '' }))
    // A failed refresh keeps the plans already shown.
    .catch((err: unknown) => set({ ...state, error: subscriptionError(err, 'Subscription boxes could not be loaded. Please try again.') }))
    .finally(() => { pending = null; });
  return pending;
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function useSubscriptionPlans() {
  const current = useSyncExternalStore(subscribe, () => state, () => INITIAL);
  useEffect(() => { void load(); }, []);
  const reload = useCallback(() => load(true), []);
  return {
    plans: current.plans,
    loading: !current.loaded && !current.error,
    error: current.loaded ? '' : current.error,
    /** Links and sections show only once the API has returned a plan. */
    available: current.plans.length > 0,
    reload,
  };
}
