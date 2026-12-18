import { apiFetch } from '../lib/api';
import type { StockAlert, StockAlertPage, StockAlertRequest } from '../types/stock-alert.types';

export const stockAlertService = {
  /** ACTIVE and NOTIFIED alerts, newest first. size is 1–100. */
  list: (token?: string | null, page = 0, size = 20) =>
    apiFetch<StockAlertPage>(`/api/v1/me/stock-alerts?page=${page}&size=${size}`, {}, token ?? undefined),

  /** Only for OUT_OF_STOCK variants; asking again for the same variant returns the existing alert. */
  create: (variantId: string, token?: string | null) =>
    apiFetch<StockAlert>(
      '/api/v1/me/stock-alerts',
      { method: 'POST', body: JSON.stringify({ variantId } satisfies StockAlertRequest) },
      token ?? undefined,
    ),

  remove: (alertId: string, token?: string | null) =>
    apiFetch<void>(`/api/v1/me/stock-alerts/${encodeURIComponent(alertId)}`, { method: 'DELETE' }, token ?? undefined),
};
