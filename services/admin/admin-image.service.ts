import { apiFetch } from '../../lib/api';
import type {
  AdminProduct,
  ProductImageCreateRequest,
  ProductImageUpdateRequest,
} from '../../types/product.types';

export const adminImageService = {
  attach: (productId: string, data: ProductImageCreateRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/products/${productId}/images`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (imageId: string, data: ProductImageUpdateRequest, token?: string | null) =>
    apiFetch<AdminProduct>(
      `/api/v1/admin/catalog/images/${imageId}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (imageId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/images/${imageId}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),
};
