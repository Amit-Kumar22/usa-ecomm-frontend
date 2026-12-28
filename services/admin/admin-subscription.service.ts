import { apiFetch } from '../../lib/api';
import type {
  AdminSubscriptionCounts,
  AdminSubscriptionPage,
  AdminSubscriptionPlan,
  AdminSubscriptionQuery,
  AdminSubscriptionSettings,
  SubscriptionPlanRequest,
  SubscriptionRunResult,
} from '../../types/admin-subscription.types';

const BASE = '/api/v1/admin/subscriptions';

export function getSubscriptionSettings(token?: string | null, signal?: AbortSignal) {
  return apiFetch<AdminSubscriptionSettings>(`${BASE}/settings`, { cache: 'no-store', signal }, token ?? undefined);
}

export function updateSubscriptionSettings(payload: AdminSubscriptionSettings, token?: string | null) {
  return apiFetch<AdminSubscriptionSettings>(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(payload) }, token ?? undefined);
}

/** Every plan, by name; not paged. */
export async function getSubscriptionPlans(token?: string | null, signal?: AbortSignal): Promise<AdminSubscriptionPlan[]> {
  const plans = await apiFetch<AdminSubscriptionPlan[] | null>(`${BASE}/plans`, { cache: 'no-store', signal }, token ?? undefined);
  return Array.isArray(plans) ? plans : [];
}

export function createSubscriptionPlan(payload: SubscriptionPlanRequest, token?: string | null) {
  return apiFetch<AdminSubscriptionPlan>(`${BASE}/plans`, { method: 'POST', body: JSON.stringify(payload) }, token ?? undefined);
}

export function updateSubscriptionPlan(planId: string, payload: SubscriptionPlanRequest, token?: string | null) {
  return apiFetch<AdminSubscriptionPlan>(`${BASE}/plans/${encodeURIComponent(planId)}`, { method: 'PUT', body: JSON.stringify(payload) }, token ?? undefined);
}

export async function getAdminSubscriptions(params: AdminSubscriptionQuery = {}, token?: string | null, signal?: AbortSignal): Promise<AdminSubscriptionPage> {
  const size = params.size ?? 20;
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  query.set('page', String(params.page ?? 0));
  query.set('size', String(size));
  const res = await apiFetch<AdminSubscriptionPage | null>(`${BASE}?${query.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  return res && Array.isArray(res.content) ? res : { content: [], page: 0, size, totalElements: 0, totalPages: 0 };
}

/** The API has no totals endpoint: each count is the list's own totalElements for that status. */
export async function getAdminSubscriptionCounts(token?: string | null, signal?: AbortSignal): Promise<AdminSubscriptionCounts> {
  const [active, paused, cancelled] = await Promise.all(
    (['ACTIVE', 'PAUSED', 'CANCELLED'] as const).map((status) => getAdminSubscriptions({ status, page: 0, size: 1 }, token, signal)),
  );
  return { active: active.totalElements, paused: paused.totalElements, cancelled: cancelled.totalElements };
}

/** Prepares every box that is due now. The backend also does this by itself every hour. */
export function runSubscriptionProcessing(token?: string | null) {
  return apiFetch<SubscriptionRunResult | null>(`${BASE}/run`, { method: 'POST' }, token ?? undefined);
}

export const adminSubscriptionService = {
  getSubscriptionSettings,
  updateSubscriptionSettings,
  getSubscriptionPlans,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  getAdminSubscriptions,
  getAdminSubscriptionCounts,
  runSubscriptionProcessing,
};
