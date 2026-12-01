import { apiFetch } from '../../lib/api';
import type { CategoryNode } from '../../types/category.types';

export const publicCategoryService = {
  tree: () =>
    apiFetch<CategoryNode[]>('/api/v1/public/catalog/categories', {
      cache: 'no-store',
    }),
};
