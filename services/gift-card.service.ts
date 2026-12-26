import { apiFetch } from '../lib/api';
import { rewardsService } from './rewards.service';
import type {
  GiftCardCaptureRequest,
  GiftCardCheck,
  GiftCardCodeRequest,
  GiftCardOptions,
  GiftCardPurchase,
  GiftCardPurchasePage,
  GiftCardPurchaseRequest,
  GiftCardRedeemed,
  MyRewards,
} from '../types/gift-card.types';

const purchasesPath = '/api/v1/me/gift-cards/purchases';

function isPurchase(value: unknown): value is GiftCardPurchase {
  return Boolean(value && typeof value === 'object' && typeof (value as GiftCardPurchase).purchaseId === 'string');
}

function toPage(raw: unknown, page: number, size: number): GiftCardPurchasePage {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<GiftCardPurchasePage>;
  const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
  return {
    content: Array.isArray(data.content) ? data.content.filter(isPurchase) : [],
    page: num(data.page, page),
    size: num(data.size, size),
    totalElements: num(data.totalElements, 0),
    totalPages: num(data.totalPages, 0),
  };
}

export const giftCardService = {
  /** GET /public/gift-cards/options — amounts and the purchase/redeem switches. Public. */
  options: (signal?: AbortSignal) =>
    apiFetch<GiftCardOptions>('/api/v1/public/gift-cards/options', { cache: 'no-store', signal }),

  /**
   * POST /me/gift-cards/purchases — creates the PayPal payment. Open approveUrl; PayPal returns
   * to /payment/return?giftCard={purchaseId}&token={paypalOrderId}. The code is emailed once paid.
   */
  async createPurchase(data: GiftCardPurchaseRequest, token?: string | null): Promise<GiftCardPurchase> {
    const raw = await apiFetch<unknown>(
      purchasesPath,
      { method: 'POST', body: JSON.stringify(data), cache: 'no-store' },
      token ?? undefined,
    );
    if (!isPurchase(raw)) throw new Error('The gift card service sent an unexpected response.');
    return raw;
  },

  /** GET /me/gift-cards/purchases — gift cards I bought, newest first. */
  async listPurchases(page: number, size: number, token?: string | null, signal?: AbortSignal): Promise<GiftCardPurchasePage> {
    const query = new URLSearchParams({ page: String(page), size: String(size) });
    const raw = await apiFetch<unknown>(`${purchasesPath}?${query.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
    return toPage(raw, page, size);
  },

  /**
   * POST /me/gift-cards/purchases/{purchaseId}/capture — after PayPal approval. Safe to call
   * again: if the webhook already finished the purchase the server answers with its final
   * state. status PAID means the card was emailed. 404: not my purchase, or the PayPal id
   * does not match.
   */
  async capturePurchase(
    purchaseId: string,
    paypalOrderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<GiftCardPurchase> {
    const body: GiftCardCaptureRequest = { paypalOrderId };
    const raw = await apiFetch<unknown>(
      `${purchasesPath}/${encodeURIComponent(purchaseId)}/capture`,
      { method: 'POST', body: JSON.stringify(body), cache: 'no-store', signal },
      token ?? undefined,
    );
    if (!isPurchase(raw)) throw new Error('The gift card service sent an unexpected response.');
    return raw;
  },

  /** POST /me/gift-cards/check — a code's amount, status and expiry. 10 tries in 10 minutes. */
  check: (code: string, token?: string | null) => {
    const body: GiftCardCodeRequest = { code };
    return apiFetch<GiftCardCheck>(
      '/api/v1/me/gift-cards/check',
      { method: 'POST', body: JSON.stringify(body), cache: 'no-store' },
      token ?? undefined,
    );
  },

  /** POST /me/gift-cards/redeem — adds the card's full value to my store credit. */
  redeem: (code: string, token?: string | null) => {
    const body: GiftCardCodeRequest = { code };
    return apiFetch<GiftCardRedeemed>(
      '/api/v1/me/gift-cards/redeem',
      { method: 'POST', body: JSON.stringify(body), cache: 'no-store' },
      token ?? undefined,
    );
  },

  /** GET /me/rewards — points and store credit balance (the one rewards service). */
  myRewards: (token?: string | null, signal?: AbortSignal): Promise<MyRewards> =>
    rewardsService.getMyRewards(token, signal),
};
