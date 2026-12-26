import { apiFetch } from '../lib/api';
import type { ApplyReferralRequest, MyRewards, RewardHistoryQuery, RewardTransactionPage } from '../types/rewards.types';

const BASE = '/api/v1/me/rewards';

/** Points, store credit and referrals of the signed-in customer (Swagger tag Rewards). */
export const rewardsService = {
  /** Balances, the store's rules and the customer's own referral code. */
  getMyRewards(token?: string | null, signal?: AbortSignal) {
    return apiFetch<MyRewards>(BASE, { cache: 'no-store', signal }, token ?? undefined);
  },

  /** Newest first. kind omitted = everything; size 1-100 (default 20). */
  getMyRewardsHistory(params: RewardHistoryQuery, token?: string | null, signal?: AbortSignal) {
    const q = new URLSearchParams();
    if (params.kind) q.set('kind', params.kind);
    q.set('page', String(Math.max(0, params.page ?? 0)));
    q.set('size', String(Math.min(100, Math.max(1, params.size ?? 20))));
    return apiFetch<RewardTransactionPage>(`${BASE}/history?${q.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  },

  /**
   * Use a friend's code: once, before the first paid order. No points are given now; both
   * customers get them when the first order meeting the minimum is delivered.
   * 400 unknown or own code; 409 already used a code or already ordered; 422 referrals are off.
   */
  applyReferralCode(data: ApplyReferralRequest, token?: string | null) {
    const body: ApplyReferralRequest = { code: data.code };
    return apiFetch<MyRewards>(`${BASE}/referral`, { method: 'POST', body: JSON.stringify(body), cache: 'no-store' }, token ?? undefined);
  },
};
