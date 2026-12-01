import { apiFetch } from '../lib/api';
import type { Address, AddressRequest } from '../types/checkout.types';

export const addressService = {
  list: (token?: string | null) =>
    apiFetch<Address[]>('/api/v1/me/addresses', {}, token ?? undefined),

  get: (addressId: string, token?: string | null) =>
    apiFetch<Address>(`/api/v1/me/addresses/${encodeURIComponent(addressId)}`, {}, token ?? undefined),

  create: (data: AddressRequest, token?: string | null) =>
    apiFetch<Address>('/api/v1/me/addresses', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),

  update: (addressId: string, data: AddressRequest, token?: string | null) =>
    apiFetch<Address>(`/api/v1/me/addresses/${encodeURIComponent(addressId)}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),

  remove: (addressId: string, token?: string | null) =>
    apiFetch<void>(`/api/v1/me/addresses/${encodeURIComponent(addressId)}`, { method: 'DELETE' }, token ?? undefined),

  setDefault: (addressId: string, token?: string | null) =>
    apiFetch<Address>(`/api/v1/me/addresses/${encodeURIComponent(addressId)}/default`, { method: 'POST' }, token ?? undefined),
};
