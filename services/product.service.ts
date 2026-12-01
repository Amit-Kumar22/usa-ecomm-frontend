import { apiFetch, apiUpload } from '../lib/api';

export const productService = {
  list: (token?: string | null) => apiFetch('/api/v1/products', {}, token ?? undefined),
  get: (id: string | number, token?: string | null) => apiFetch(`/api/v1/products/${id}`, {}, token ?? undefined),
  create: (data: unknown, token?: string | null) => apiFetch('/api/v1/products', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  update: (id: string | number, data: unknown, token?: string | null) => apiFetch(`/api/v1/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  remove: (id: string | number, token?: string | null) => apiFetch(`/api/v1/products/${id}`, { method: 'DELETE' }, token ?? undefined),
  uploadImage: (formData: FormData, token?: string | null) => apiUpload('/api/v1/products/upload', formData, token ?? undefined),
};