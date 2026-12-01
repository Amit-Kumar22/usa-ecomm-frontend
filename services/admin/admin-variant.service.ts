import { apiFetch } from '../../lib/api';
import type { AdminProduct } from '../../types/product.types';
import type { VariantRequest } from '../../types/variant.types';

export const adminVariantService = {
  create: (productId: string, data: VariantRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/products/${productId}/variants`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (variantId: string, data: VariantRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/variants/${variantId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (variantId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/variants/${variantId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
