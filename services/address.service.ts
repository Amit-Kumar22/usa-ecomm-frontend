import { apiFetch } from '../lib/api';
import type { Address, AddressRequest } from '../types/checkout.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function unwrapPayload(raw: unknown): unknown {
  if (isRecord(raw) && 'data' in raw && raw.data !== undefined) return raw.data;
  return raw;
}

function toAddress(raw: unknown): Address {
  return (unwrapPayload(raw) || {}) as Address;
}

function toAddressList(raw: unknown): Address[] {
  const value = unwrapPayload(raw);
  if (Array.isArray(value)) return value as Address[];
  if (isRecord(value) && Array.isArray(value.content)) return value.content as Address[];
  return [];
}

export const addressService = {
  list: async (token?: string | null, signal?: AbortSignal) => {
    const raw = await apiFetch<unknown>(
      '/api/v1/me/addresses',
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return toAddressList(raw);
  },

  get: async (addressId: string, token?: string | null, signal?: AbortSignal) => {
    const raw = await apiFetch<unknown>(
      `/api/v1/me/addresses/${encodeURIComponent(addressId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return toAddress(raw);
  },

  create: async (data: AddressRequest, token?: string | null) => {
    const raw = await apiFetch<unknown>(
      '/api/v1/me/addresses',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return toAddress(raw);
  },

  update: async (addressId: string, data: AddressRequest, token?: string | null) => {
    const raw = await apiFetch<unknown>(
      `/api/v1/me/addresses/${encodeURIComponent(addressId)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return toAddress(raw);
  },

  remove: (addressId: string, token?: string | null) =>
    apiFetch<void>(
      `/api/v1/me/addresses/${encodeURIComponent(addressId)}`,
      { method: 'DELETE' },
      token ?? undefined,
    ),

  setDefault: async (addressId: string, token?: string | null) => {
    const raw = await apiFetch<unknown>(
      `/api/v1/me/addresses/${encodeURIComponent(addressId)}/default`,
      { method: 'POST' },
      token ?? undefined,
    );
    return toAddress(raw);
  },
};
