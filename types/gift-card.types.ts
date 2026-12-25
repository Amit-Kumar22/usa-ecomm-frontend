import type { Money } from './category.types';

export type GiftCardPurchaseStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

/** GiftCardPurchase (OpenAPI): a gift card bought through PayPal. */
export interface GiftCardPurchase {
  amount?: Money | null;
  /** Open it to pay; only when just created. */
  approveUrl?: string | null;
  /** Last 4 of the card once paid. */
  cardLast4?: string | null;
  createdAt?: string | null;
  paidAt?: string | null;
  paypalOrderId?: string | null;
  purchaseId: string;
  recipientEmail?: string | null;
  recipientName?: string | null;
  status?: GiftCardPurchaseStatus | string | null;
}

/** POST /api/v1/me/gift-cards/purchases/{purchaseId}/capture */
export interface GiftCardCaptureRequest {
  /** The token PayPal added to the return URL. */
  paypalOrderId: string;
}

/** Card statuses from POST /me/gift-cards/check (EXPIRED is reported there, not stored). */
export type GiftCardStatus = 'ACTIVE' | 'REDEEMED' | 'DISABLED' | 'EXPIRED';

/** POST /api/v1/me/gift-cards/purchases — GiftCardPurchaseRequest (OpenAPI). */
export interface GiftCardPurchaseRequest {
  /** USD, between the options' minAmount and maxAmount. */
  amount: number;
  message?: string;
  /** WEB for the website (PayPal returns to /payment/return). */
  platform: 'WEB';
  /** Who gets the code by email; can be the buyer. */
  recipientEmail: string;
  recipientName?: string;
  senderName?: string;
}

/** Body of POST /me/gift-cards/check and POST /me/gift-cards/redeem — GiftCardCodeRequest. */
export interface GiftCardCodeRequest {
  code: string;
}

/** POST /api/v1/me/gift-cards/check — GiftCardCheck (OpenAPI). */
export interface GiftCardCheck {
  amount?: Money | null;
  expiresAt?: string | null;
  status?: GiftCardStatus | string | null;
}

/** POST /api/v1/me/gift-cards/redeem — GiftCardRedeemed (OpenAPI). */
export interface GiftCardRedeemed {
  /** Added to store credit. */
  amount?: Money | null;
  storeCreditBalance?: Money | null;
}

/** GET /api/v1/public/gift-cards/options — GiftCardSettings (OpenAPI). */
export interface GiftCardOptions {
  maxAmount?: Money | null;
  minAmount?: Money | null;
  presetAmounts?: Money[] | null;
  /** Hide the buy form when false. */
  purchaseEnabled?: boolean;
  /** Hide the redeem form when false (needs store credit on in the rewards settings). */
  redeemEnabled?: boolean;
  validityDays?: number | null;
}

/** GET /api/v1/me/gift-cards/purchases — PageResponseGiftCardPurchase (OpenAPI). */
export interface GiftCardPurchasePage {
  content: GiftCardPurchase[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** GET /api/v1/me/rewards — Rewards (OpenAPI); the fields this site reads. */
export interface MyRewards {
  pointsBalance?: number | null;
  pointsEnabled?: boolean | null;
  pointsValue?: Money | null;
  storeCreditBalance?: Money | null;
  storeCreditEnabled?: boolean | null;
}
