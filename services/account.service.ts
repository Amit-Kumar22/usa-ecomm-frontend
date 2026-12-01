import { apiFetch } from '../lib/api';

export const accountService = {
  profile: (token?: string | null) => apiFetch('/api/v1/account/profile', {}, token ?? undefined),
  updateProfile: (data: unknown, token?: string | null) => apiFetch('/api/v1/account/profile', { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  addresses: (token?: string | null) => apiFetch('/api/v1/account/addresses', {}, token ?? undefined),
  createAddress: (data: unknown, token?: string | null) => apiFetch('/api/v1/account/addresses', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  updateAddress: (id: string | number, data: unknown, token?: string | null) => apiFetch(`/api/v1/account/addresses/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  deleteAddress: (id: string | number, token?: string | null) => apiFetch(`/api/v1/account/addresses/${id}`, { method: 'DELETE' }, token ?? undefined),
  orders: (token?: string | null) => apiFetch('/api/v1/account/orders', {}, token ?? undefined),
  order: (id: string | number, token?: string | null) => apiFetch(`/api/v1/account/orders/${id}`, {}, token ?? undefined),
};