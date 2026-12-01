import { apiFetch } from '../../lib/api';
import type {
  AdminProduct,
  AdminProductSummary,
  PageResponse,
  ProductRequest,
  ProductStatus,
} from '../../types/product.types';

export interface AdminProductQuery {
  q?: string;
  status?: ProductStatus | '';
  categoryId?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export const adminProductService = {
  list: (params: AdminProductQuery = {}, token?: string | null) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.status) qs.set('status', params.status);
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 10));
    qs.set('sort', params.sort || 'updatedAt,DESC');
    return apiFetch<PageResponse<AdminProductSummary>>(
      `/api/v1/admin/catalog/products?${qs.toString()}`,
      {},
      token ?? undefined,
    );
  },

  get: (productId: string, token?: string | null) =>
    apiFetch<AdminProduct>(`/api/v1/admin/catalog/products/${productId}`, {}, token ?? undefined),

  create: (data: ProductRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      '/api/v1/admin/catalog/products',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (productId: string, data: ProductRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/products/${productId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  updateStatus: (productId: string, status: ProductStatus, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/products/${productId}/status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token ?? undefined,
    ),

  remove: (productId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/products/${productId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
