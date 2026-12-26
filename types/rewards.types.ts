/**
 * The signed-in customer's rewards (Swagger tag Rewards: /api/v1/me/rewards). The response schema
 * (Rewards) and the history page are the same ones the admin rewards screens read, so the shapes
 * are shared rather than declared twice.
 */
import type { CustomerRewards } from './admin-rewards.types';

export type {
  RewardKind,
  RewardReason,
  RewardsReferral,
  RewardTransaction,
  RewardTransactionPage,
  RewardHistoryQuery,
} from './admin-rewards.types';

/** GET /api/v1/me/rewards and the POST .../referral response (schema Rewards). */
export type MyRewards = CustomerRewards;

/** POST /api/v1/me/rewards/referral (schema ReferralRequest). */
export interface ApplyReferralRequest {
  /** A friend's referral code; max 16 characters. */
  code: string;
}
