import { apiFetch } from '../../lib/api';
import type { AdminCoupon, CouponRequest } from '../../types/coupon.types';
import type { PageResponse } from '../../types/product.types';

export interface AdminCouponQuery {
  q?: string;
  active?: boolean;
  page?: number;
  size?: number;
  sort?: string;
}

export const adminCouponService = {
  list: (params: AdminCouponQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.active !== undefined && params.active !== null) qs.set('active', String(params.active));
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 10));
    qs.set('sort', params.sort || 'createdAt,DESC');
    return apiFetch<PageResponse<AdminCoupon>>(
      `/api/v1/admin/coupons?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },

  get: (couponId: string, token?: string | null) =>
    apiFetch<AdminCoupon>(`/api/v1/admin/coupons/${couponId}`, {}, token ?? undefined),

  create: (data: CouponRequest, token?: string | null) =>
    apiFetch<AdminCoupon>(
      '/api/v1/admin/coupons',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (couponId: string, data: CouponRequest, token?: string | null) =>
    apiFetch<AdminCoupon>(
      `/api/v1/admin/coupons/${couponId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (couponId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/coupons/${couponId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
