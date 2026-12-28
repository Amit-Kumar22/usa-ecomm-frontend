import type { Money } from './category.types';
import type { GiftCardOptions } from './gift-card.types';

/** Stored statuses. An expired card stays ACTIVE and carries `expired: true`. */
export type AdminGiftCardApiStatus = 'ACTIVE' | 'REDEEMED' | 'DISABLED';
export type AdminGiftCardStatus = AdminGiftCardApiStatus | 'EXPIRED';

/** GiftCard (OpenAPI, admin). Never holds the full code. */
export interface AdminGiftCard {
  giftCardId: string;
  amount?: Money | null;
  codeLast4?: string | null;
  createdAt?: string | null;
  disabledReason?: string | null;
  expired?: boolean | null;
  expiresAt?: string | null;
  message?: string | null;
  note?: string | null;
  recipientEmail?: string | null;
  recipientName?: string | null;
  redeemedAt?: string | null;
  redeemedByUserId?: string | null;
  senderName?: string | null;
  source?: string | null;
  status?: AdminGiftCardApiStatus | string | null;
  /**
   * Not in the OpenAPI schema yet. A refund needs it (it is not the giftCardId), so Refund
   * is offered only for cards on which the API sends it.
   */
  purchaseId?: string | null;
}

export interface AdminGiftCardPage {
  content: AdminGiftCard[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** GET /api/v1/admin/gift-cards */
export interface AdminGiftCardQuery {
  status?: AdminGiftCardApiStatus | '';
  /** Recipient email or the last 4 of the code. */
  q?: string;
  page?: number;
  size?: number;
}

/** POST /api/v1/admin/gift-cards — IssueGiftCardRequest */
export interface IssueGiftCardRequest {
  amount: number;
  expiresAt?: string;
  message?: string;
  note?: string;
  recipientEmail?: string;
  recipientName?: string;
  sendEmail: boolean;
  senderName?: string;
}

/** 201 of POST /api/v1/admin/gift-cards: the only response with the full code. */
export interface IssuedGiftCard {
  card: AdminGiftCard;
  code: string;
}

export interface DisableGiftCardRequest {
  reason: string;
}

/** Same schema as the public options. */
export type AdminGiftCardSettings = GiftCardOptions;

/** PUT /api/v1/admin/gift-cards/settings. validityDays null = never expires. */
export interface AdminGiftCardSettingsRequest {
  maxAmount: number;
  minAmount: number;
  presetAmounts: number[];
  purchaseEnabled: boolean;
  validityDays: number | null;
}

/** Cards per status. `expired` is null when there are too many active cards to check. */
export interface AdminGiftCardStats {
  total: number;
  /** As the API counts it: includes expired cards. */
  active: number;
  redeemed: number;
  disabled: number;
  expired: number | null;
}
