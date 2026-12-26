import { apiFetch } from '../lib/api';
import type { CreatePriceAlertRequest, PriceAlert, PriceAlertPage, PriceAlertQuery } from '../types/price-alert.types';

const BASE = '/api/v1/me/price-alerts';

/** Price-drop alerts of the signed-in customer (Swagger: /api/v1/me/price-alerts). */
export const priceAlertService = {
  /** ACTIVE and NOTIFIED alerts, newest first. size 1-100 (default 20). */
  getMyPriceAlerts(params: PriceAlertQuery, token: string, signal?: AbortSignal) {
    const q = new URLSearchParams({ page: String(params.page ?? 0), size: String(params.size ?? 20) });
    return apiFetch<PriceAlertPage>(`${BASE}?${q.toString()}`, { cache: 'no-store', signal }, token);
  },

  /**
   * Watch a variant's price: any drop, or down to targetPrice (USD). Repeating it is harmless and
   * restarts the alert with today's price as the reference. 400 when the target is not below the
   * current price; 404 when the variant is not on sale; 422 at 50 active alerts.
   */
  createPriceAlert(payload: CreatePriceAlertRequest, token: string) {
    const body: CreatePriceAlertRequest = {
      variantId: payload.variantId,
      ...(payload.targetPrice != null ? { targetPrice: payload.targetPrice } : {}),
    };
    return apiFetch<PriceAlert>(BASE, { method: 'POST', body: JSON.stringify(body) }, token);
  },

  /** 204; 404 when it is not the customer's alert. No body. */
  deletePriceAlert(alertId: string, token: string) {
    return apiFetch<void>(`${BASE}/${encodeURIComponent(alertId)}`, { method: 'DELETE' }, token);
  },
};
