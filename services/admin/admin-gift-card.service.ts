import { apiFetch } from '../../lib/api';
import type { GiftCardPurchase } from '../../types/gift-card.types';
import type {
  AdminGiftCard,
  AdminGiftCardPage,
  AdminGiftCardQuery,
  AdminGiftCardSettings,
  AdminGiftCardSettingsRequest,
  AdminGiftCardStats,
  DisableGiftCardRequest,
  IssuedGiftCard,
  IssueGiftCardRequest,
} from '../../types/admin-gift-card.types';
import { isExpiredCard } from '../../lib/admin-gift-cards';

const BASE = '/api/v1/admin/gift-cards';
const cardPath = (id: string, suffix = '') => `${BASE}/${encodeURIComponent(id)}${suffix}`;

/** The API has no expired filter or count, so active cards are read in pages of 100, up to this many. */
const SCAN_SIZE = 100;
const SCAN_MAX_PAGES = 10;
export const EXPIRED_SCAN_LIMIT = SCAN_SIZE * SCAN_MAX_PAGES;

async function getGiftCards(params: AdminGiftCardQuery, token?: string | null, signal?: AbortSignal): Promise<AdminGiftCardPage> {
  const page = params.page ?? 0;
  const size = params.size ?? 20;
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.q?.trim()) q.set('q', params.q.trim());
  q.set('page', String(page));
  q.set('size', String(size));
  const res = await apiFetch<Partial<AdminGiftCardPage> | null>(`${BASE}?${q.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  const content = Array.isArray(res?.content) ? res.content : [];
  return {
    content,
    page: res?.page ?? page,
    size: res?.size ?? size,
    totalElements: res?.totalElements ?? content.length,
    totalPages: res?.totalPages ?? (content.length ? 1 : 0),
  };
}

/** Expired cards, found among the active ones. `complete` is false when there were more than the limit. */
async function getExpiredGiftCards(q: string, token?: string | null, signal?: AbortSignal) {
  const first = await getGiftCards({ status: 'ACTIVE', q, page: 0, size: SCAN_SIZE }, token, signal);
  const cards = [...first.content];
  const pages = Math.min(first.totalPages, SCAN_MAX_PAGES);
  for (let page = 1; page < pages; page += 1) {
    cards.push(...(await getGiftCards({ status: 'ACTIVE', q, page, size: SCAN_SIZE }, token, signal)).content);
  }
  return { cards: cards.filter((card) => isExpiredCard(card)), active: first.totalElements, complete: first.totalPages <= SCAN_MAX_PAGES };
}

export const adminGiftCardService = {
  getGiftCards,
  getExpiredGiftCards,

  /** Real totals from the list endpoint; there is no statistics endpoint. */
  async getGiftCardStats(token?: string | null, signal?: AbortSignal): Promise<AdminGiftCardStats> {
    const count = async (status: AdminGiftCardQuery['status']) => (await getGiftCards({ status, page: 0, size: 1 }, token, signal)).totalElements;
    const [total, redeemed, disabled, scan] = await Promise.all([count(''), count('REDEEMED'), count('DISABLED'), getExpiredGiftCards('', token, signal)]);
    return { total, redeemed, disabled, active: scan.active, expired: scan.complete ? scan.cards.length : null };
  },

  getGiftCardById(giftCardId: string, token?: string | null, signal?: AbortSignal) {
    return apiFetch<AdminGiftCard>(cardPath(giftCardId), { cache: 'no-store', signal }, token ?? undefined);
  },

  /** The full code is only in this response. */
  createGiftCard(payload: IssueGiftCardRequest, token?: string | null) {
    return apiFetch<IssuedGiftCard>(BASE, { method: 'POST', body: JSON.stringify(payload) }, token ?? undefined);
  },

  /** 409 when the card is already used or disabled. */
  disableGiftCard(giftCardId: string, payload: DisableGiftCardRequest, token?: string | null) {
    return apiFetch<AdminGiftCard>(cardPath(giftCardId, '/disable'), { method: 'POST', body: JSON.stringify({ reason: payload.reason.trim() }) }, token ?? undefined);
  },

  /** Takes the purchase's own ID, not the card's. 409 not paid or already used; 422 PayPal refused. */
  refundGiftCardPurchase(purchaseId: string, token?: string | null) {
    return apiFetch<GiftCardPurchase>(`${BASE}/purchases/${encodeURIComponent(purchaseId)}/refund`, { method: 'POST' }, token ?? undefined);
  },

  getGiftCardSettings(token?: string | null, signal?: AbortSignal) {
    return apiFetch<AdminGiftCardSettings>(`${BASE}/settings`, { cache: 'no-store', signal }, token ?? undefined);
  },

  updateGiftCardSettings(payload: AdminGiftCardSettingsRequest, token?: string | null) {
    const body: AdminGiftCardSettingsRequest = {
      maxAmount: payload.maxAmount,
      minAmount: payload.minAmount,
      presetAmounts: payload.presetAmounts,
      purchaseEnabled: payload.purchaseEnabled,
      validityDays: payload.validityDays,
    };
    return apiFetch<AdminGiftCardSettings>(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(body) }, token ?? undefined);
  },
};
