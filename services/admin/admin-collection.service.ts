import { apiFetch } from '../../lib/api';
import { adminProductService } from './admin-product.service';
import type { AdminCollection, CollectionProductsRequest, CollectionRequest } from '../../types/collection.types';

async function listAssignableProducts(token?: string | null) {
  const first = await adminProductService.list({ page: 0, size: 200 }, token);
  const content = first?.content ?? [];
  const totalPages = first?.totalPages ?? 1;
  const all = [...content];

  for (let page = 1; page < totalPages; page += 1) {
    const next = await adminProductService.list({ page, size: 200 }, token);
    all.push(...(next?.content ?? []));
  }

  return all;
}

export const adminCollectionService = {
  list: (token?: string | null) =>
    apiFetch<AdminCollection[]>(`/api/v1/admin/catalog/collections`, {}, token ?? undefined),

  get: (collectionId: string, token?: string | null) =>
    apiFetch<AdminCollection>(`/api/v1/admin/catalog/collections/${encodeURIComponent(collectionId)}`, {}, token ?? undefined),

  create: (data: CollectionRequest, token?: string | null) =>
    apiFetch<AdminCollection>(
      `/api/v1/admin/catalog/collections`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  update: (collectionId: string, data: CollectionRequest, token?: string | null) =>
    apiFetch<AdminCollection>(
      `/api/v1/admin/catalog/collections/${encodeURIComponent(collectionId)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  remove: (collectionId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/admin/catalog/collections/${encodeURIComponent(collectionId)}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),

  updateProducts: (collectionId: string, data: CollectionProductsRequest, token?: string | null) =>
    apiFetch<AdminCollection>(
      `/api/v1/admin/catalog/collections/${encodeURIComponent(collectionId)}/products`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  listProducts: (token?: string | null) =>
    listAssignableProducts(token),
};
