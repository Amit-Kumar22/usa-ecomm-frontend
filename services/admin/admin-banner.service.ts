import { apiFetch } from '../../lib/api';
import type { AdminBanner, BannerRequest } from '../../types/banner.types';

export const adminBannerService = {
  list: (token?: string | null) =>
    apiFetch<AdminBanner[]>('/api/v1/admin/catalog/banners', {}, token ?? undefined),

  get: (bannerId: string, token?: string | null) =>
    apiFetch<AdminBanner>(`/api/v1/admin/catalog/banners/${bannerId}`, {}, token ?? undefined),

  create: (data: BannerRequest, token?: string | null) =>
    apiFetch<AdminBanner>(
      '/api/v1/admin/catalog/banners',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (bannerId: string, data: BannerRequest, token?: string | null) =>
    apiFetch<AdminBanner>(
      `/api/v1/admin/catalog/banners/${bannerId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (bannerId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/banners/${bannerId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
