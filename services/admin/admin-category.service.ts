import { apiFetch } from '../../lib/api';
import type { AdminCategory, CategoryRequest } from '../../types/category.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function categoryListFrom(value: unknown, depth = 0): AdminCategory[] | null {
  if (Array.isArray(value)) return value as AdminCategory[];
  if (!isRecord(value) || depth >= 3) return null;
  if (Array.isArray(value.content)) return value.content as AdminCategory[];
  return categoryListFrom(value.data, depth + 1) ?? categoryListFrom(value.result, depth + 1);
}

export const adminCategoryService = {
  list: async (token?: string | null): Promise<AdminCategory[]> => {
    const raw = await apiFetch<unknown>('/api/v1/admin/catalog/categories', {}, token ?? undefined);
    const categories = categoryListFrom(raw);
    if (!categories) {
      throw new Error('Unexpected response from the category API.');
    }
    return categories;
  },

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
