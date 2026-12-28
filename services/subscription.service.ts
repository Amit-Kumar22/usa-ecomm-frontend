import { apiFetch } from '../lib/api';
import type { SubscribeRequest, Subscription, SubscriptionAction, SubscriptionPlan } from '../types/subscription.types';

const PLANS = '/api/v1/public/subscription-plans';
const MINE = '/api/v1/me/subscriptions';

function toSubscription(raw: unknown): Subscription {
  if (raw && typeof raw === 'object' && typeof (raw as Subscription).subscriptionId === 'string') return raw as Subscription;
  throw new Error('The subscription service sent an unexpected response.');
}

/** The four actions take no request body and answer with the changed subscription. */
async function act(id: string, action: SubscriptionAction, token?: string | null): Promise<Subscription> {
  return toSubscription(await apiFetch<unknown>(
    `${MINE}/${encodeURIComponent(id)}/${action}`,
    { method: 'POST', cache: 'no-store' },
    token ?? undefined,
  ));
}

/**
 * Subscription boxes (Swagger tag "Subscription boxes"). Nothing here takes a payment: when a box is
 * due the backend adds its items to the cart and issues a coupon, and the customer checks out.
 */
export const subscriptionService = {
  /** Active plans with today's box price. Empty while subscriptions are switched off. */
  async getSubscriptionPlans(): Promise<SubscriptionPlan[]> {
    const raw = await apiFetch<unknown>(PLANS, { cache: 'no-store' });
    return Array.isArray(raw)
      ? (raw as SubscriptionPlan[]).filter((plan) => plan && plan.active === true && plan.planId && plan.slug)
      : [];
  },

  /** 404 when the plan does not exist or is not offered. */
  getSubscriptionPlanBySlug: (slug: string) =>
    apiFetch<SubscriptionPlan>(`${PLANS}/${encodeURIComponent(slug)}`, { cache: 'no-store' }),

  /** 404 unknown plan; 409 too many subscriptions; 422 subscriptions are off. */
  async createSubscription(payload: SubscribeRequest, token?: string | null): Promise<Subscription> {
    const body: SubscribeRequest = {
      planId: payload.planId,
      ...(payload.firstBoxOn ? { firstBoxOn: payload.firstBoxOn } : {}),
    };
    return toSubscription(await apiFetch<unknown>(MINE, { method: 'POST', body: JSON.stringify(body), cache: 'no-store' }, token ?? undefined));
  },

  /** My subscriptions with their recent boxes and coupon codes, newest first. */
  async getMySubscriptions(token?: string | null, signal?: AbortSignal): Promise<Subscription[]> {
    const raw = await apiFetch<unknown>(MINE, { cache: 'no-store', signal }, token ?? undefined);
    return Array.isArray(raw) ? (raw as Subscription[]).filter((item) => item && item.subscriptionId) : [];
  },

  /** No boxes until resumed. 409 when cancelled. */
  pauseSubscription: (id: string, token?: string | null) => act(id, 'pause', token),
  /** A missed box date moves to today. 409 when cancelled; 422 when the plan is not offered now. */
  resumeSubscription: (id: string, token?: string | null) => act(id, 'resume', token),
  /** Moves the next box date by one interval. 409 when cancelled. */
  skipSubscription: (id: string, token?: string | null) => act(id, 'skip', token),
  /** Cannot be undone. 409 when already cancelled. */
  cancelSubscription: (id: string, token?: string | null) => act(id, 'cancel', token),
};
