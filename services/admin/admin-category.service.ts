import { apiFetch } from '../../lib/api';
import type { AdminCategory, CategoryRequest } from '../../types/category.types';

export const adminCategoryService = {
  list: (token?: string | null) =>
    apiFetch<AdminCategory[]>('/api/v1/admin/catalog/categories', {}, token ?? undefined),

  get: (categoryId: string, token?: string | null) =>
    apiFetch<AdminCategory>(`/api/v1/admin/catalog/categories/${categoryId}`, {}, token ?? undefined),

  create: (data: CategoryRequest, token?: string | null) =>
    apiFetch<AdminCategory>(
      '/api/v1/admin/catalog/categories',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (categoryId: string, data: CategoryRequest, token?: string | null) =>
    apiFetch<AdminCategory>(
      `/api/v1/admin/catalog/categories/${categoryId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (categoryId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/categories/${categoryId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
