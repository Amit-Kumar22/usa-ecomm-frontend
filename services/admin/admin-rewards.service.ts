import { apiFetch } from '../../lib/api';
import type {
  CustomerRewards,
  RewardAdjustmentRequest,
  RewardHistoryQuery,
  RewardsSettingsRequest,
  RewardsSettingsView,
  RewardTransactionPage,
} from '../../types/admin-rewards.types';

const BASE = '/api/v1/admin/rewards';
const customerPath = (userId: string, suffix = '') => `${BASE}/customers/${encodeURIComponent(userId)}${suffix}`;

export const adminRewardsService = {
  getAdminRewardsSettings(token?: string | null) {
    return apiFetch<RewardsSettingsView>(`${BASE}/settings`, { cache: 'no-store' }, token ?? undefined);
  },

  /** PUT with every field (Swagger: "Send every field. Changes apply to new checkouts"). */
  updateAdminRewardsSettings(payload: RewardsSettingsRequest, token?: string | null) {
    const body: RewardsSettingsRequest = {
      pointsEnabled: payload.pointsEnabled,
      earnPointsPerDollar: payload.earnPointsPerDollar,
      redeemPointsPerDollar: payload.redeemPointsPerDollar,
      minRedeemPoints: payload.minRedeemPoints,
      maxRedeemPercent: payload.maxRedeemPercent,
      // "empty = never": sent as null, never turned into 0 or a default.
      expireAfterInactiveDays: payload.expireAfterInactiveDays,
      storeCreditEnabled: payload.storeCreditEnabled,
      referralEnabled: payload.referralEnabled,
      referrerRewardPoints: payload.referrerRewardPoints,
      refereeRewardPoints: payload.refereeRewardPoints,
      referralMinOrder: payload.referralMinOrder,
      restoreOnFullRefund: payload.restoreOnFullRefund,
    };
    return apiFetch<RewardsSettingsView>(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(body) }, token ?? undefined);
  },

  /** A customer's balances, referral code and the store rules. 404 when no such customer. */
  getCustomerRewards(userId: string, token?: string | null, signal?: AbortSignal) {
    return apiFetch<CustomerRewards>(customerPath(userId), { cache: 'no-store', signal }, token ?? undefined);
  },

  getCustomerRewardsHistory(userId: string, params: RewardHistoryQuery, token?: string | null, signal?: AbortSignal) {
    const q = new URLSearchParams();
    if (params.kind) q.set('kind', params.kind);
    q.set('page', String(params.page ?? 0));
    q.set('size', String(params.size ?? 20));
    return apiFetch<RewardTransactionPage>(`${customerPath(userId, '/history')}?${q.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  },

  /** Signed amount: positive adds, negative takes. 400 zero/fractional points; 422 would go below zero. */
  adjustCustomerRewards(userId: string, payload: RewardAdjustmentRequest, token?: string | null) {
    const body: RewardAdjustmentRequest = { amount: payload.amount, kind: payload.kind, note: payload.note.trim() };
    return apiFetch<CustomerRewards>(customerPath(userId, '/adjust'), { method: 'POST', body: JSON.stringify(body) }, token ?? undefined);
  },
};
