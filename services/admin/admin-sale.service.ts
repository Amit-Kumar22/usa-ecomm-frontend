import { apiFetch } from '../../lib/api';
import type { AdminSaleQuery, CreateSaleRequest, Sale, SalePage, UpdateSaleRequest } from '../../types/sale.types';

const BASE = '/api/v1/admin/sales';

/** Only the SaleRequest fields, so nothing extra reaches the API. */
function body(p: CreateSaleRequest): string {
  return JSON.stringify({
    name: p.name,
    ...(p.slug ? { slug: p.slug } : {}),
    description: p.description ?? '',
    bannerUrl: p.bannerUrl ?? '',
    percentOff: p.percentOff,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    productIds: p.productIds ?? [],
    categoryIds: p.categoryIds ?? [],
  });
}

export const adminSaleService = {
  /** GET /admin/sales — newest start first. */
  getAdminSales(params: AdminSaleQuery, token?: string | null, signal?: AbortSignal) {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    q.set('page', String(params.page ?? 0));
    q.set('size', String(params.size ?? 20));
    return apiFetch<SalePage>(`${BASE}?${q.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  },

  getAdminSaleById(saleId: string, token?: string | null, signal?: AbortSignal) {
    return apiFetch<Sale>(`${BASE}/${encodeURIComponent(saleId)}`, { cache: 'no-store', signal }, token ?? undefined);
  },

  /** 201 with the scheduled sale; 409 when the slug is taken. */
  createAdminSale(payload: CreateSaleRequest, token?: string | null) {
    return apiFetch<Sale>(BASE, { method: 'POST', body: body(payload) }, token ?? undefined);
  },

  /** Scheduled sales only; 409 once started or finished. */
  updateAdminSale(saleId: string, payload: UpdateSaleRequest, token?: string | null) {
    return apiFetch<Sale>(`${BASE}/${encodeURIComponent(saleId)}`, { method: 'PUT', body: body(payload) }, token ?? undefined);
  },

  /** Cancels a scheduled sale or ends a running one now (prices go back, except ones staff changed). No body. */
  stopAdminSale(saleId: string, token?: string | null) {
    return apiFetch<Sale>(`${BASE}/${encodeURIComponent(saleId)}/stop`, { method: 'POST' }, token ?? undefined);
  },
};
