import type { Money } from './category.types';

export type RewardKind = 'POINTS' | 'STORE_CREDIT';
export type RewardReason =
  | 'EARNED' | 'EARN_REVERSED' | 'REDEEMED' | 'REDEMPTION_RETURNED' | 'EXPIRED'
  | 'REFERRAL_REFERRER' | 'REFERRAL_REFEREE' | 'ADMIN_ADJUSTMENT' | 'GIFT_CARD' | 'RETURN_REFUND';

/** GET/PUT response (schema RewardsSettingsView). referralMinOrder is Money here. */
export interface RewardsSettingsView {
  pointsEnabled?: boolean | null;
  earnPointsPerDollar?: number | null;
  redeemPointsPerDollar?: number | null;
  minRedeemPoints?: number | null;
  maxRedeemPercent?: number | null;
  /** Null when points never lapse. */
  expireAfterInactiveDays?: number | null;
  storeCreditEnabled?: boolean | null;
  referralEnabled?: boolean | null;
  referrerRewardPoints?: number | null;
  refereeRewardPoints?: number | null;
  referralMinOrder?: Money | null;
  restoreOnFullRefund?: boolean | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

/** PUT body (schema RewardsSettings): every field; referralMinOrder is a USD number; null expiry = never. */
export interface RewardsSettingsRequest {
  pointsEnabled: boolean;
  earnPointsPerDollar: number;
  redeemPointsPerDollar: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  expireAfterInactiveDays: number | null;
  storeCreditEnabled: boolean;
  referralEnabled: boolean;
  referrerRewardPoints: number;
  refereeRewardPoints: number;
  referralMinOrder: number;
  restoreOnFullRefund: boolean;
}

export interface RewardsReferral {
  code?: string | null;
  enabled?: boolean | null;
  friendsRewarded?: number | null;
  minOrder?: Money | null;
  refereeRewardPoints?: number | null;
  /** True when this customer joined with someone's code. */
  referred?: boolean | null;
  referrerRewardPoints?: number | null;
}

/** GET /admin/rewards/customers/{userId} and the adjust response (schema Rewards). */
export interface CustomerRewards {
  pointsEnabled?: boolean | null;
  pointsBalance?: number | null;
  pointsValue?: Money | null;
  pointsExpireAt?: string | null;
  earnPointsPerDollar?: number | null;
  redeemPointsPerDollar?: number | null;
  minRedeemPoints?: number | null;
  maxRedeemPercent?: number | null;
  expireAfterInactiveDays?: number | null;
  storeCreditEnabled?: boolean | null;
  storeCreditBalance?: Money | null;
  referral?: RewardsReferral | null;
}

/** schema RewardTransaction. amount/balanceAfter are points, or USD cents for STORE_CREDIT. */
export interface RewardTransaction {
  transactionId: string;
  kind?: RewardKind | string | null;
  amount?: number | null;
  balanceAfter?: number | null;
  /** The amount as money, STORE_CREDIT only. */
  credit?: Money | null;
  reason?: RewardReason | string | null;
  orderNumber?: string | null;
  note?: string | null;
  createdAt?: string | null;
}

export interface RewardTransactionPage {
  content: RewardTransaction[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface RewardHistoryQuery {
  kind?: RewardKind | '';
  page?: number;
  /** 1-100, default 20. */
  size?: number;
}

/** POST .../adjust (schema RewardAdjustmentRequest): positive adds, negative takes. */
export interface RewardAdjustmentRequest {
  /** POINTS: whole points (500, -200). STORE_CREDIT: USD (10.00, -5.00). */
  amount: number;
  kind: RewardKind;
  /** Shown to the customer; max 300. */
  note: string;
}
