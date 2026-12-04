import { apiFetch } from '../../lib/api';
import type { CategoryNode } from '../../types/category.types';

const CATEGORY_CACHE_TTL_MS = 2 * 60 * 1000;
let categoryCache: { data: CategoryNode[]; timestamp: number } | null = null;
let categoryInFlight: Promise<CategoryNode[]> | null = null;

export const publicCategoryService = {
  tree: (force = false) => {
    if (!force && categoryCache && Date.now() - categoryCache.timestamp < CATEGORY_CACHE_TTL_MS) {
      return Promise.resolve(categoryCache.data);
    }
    if (!force && categoryInFlight) return categoryInFlight;
    categoryInFlight = apiFetch<CategoryNode[]>('/api/v1/public/catalog/categories', {
      cache: 'no-store',
    })
      .then((data) => {
        categoryCache = { data, timestamp: Date.now() };
        return data;
      })
      .finally(() => {
        categoryInFlight = null;
      });
    return categoryInFlight;
  },
};
