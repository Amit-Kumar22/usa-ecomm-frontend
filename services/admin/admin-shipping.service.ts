import { apiFetch } from '../../lib/api';
import type {
  ShippingServiceLevel,
  ShippingSlabsRequest,
  ShippingZone,
  ShippingZoneRate,
  ShippingZoneRequest,
} from '../../types/shipping.types';

const BASE = '/api/v1/admin/shipping/zones';

function unwrapList(raw: any): any[] {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.result)) return raw.result;
  if (raw?.data && Array.isArray(raw.data.content)) return raw.data.content;
  return [];
}

function normalizeRate(raw: any): ShippingZoneRate {
  return {
    price: raw?.price ?? { amount: '0.00', amountMinor: 0, currency: 'USD' },
    serviceLevel: raw?.serviceLevel === 'EXPRESS' ? 'EXPRESS' : 'STANDARD',
    upToWeightG: Number(raw?.upToWeightG ?? 0),
  };
}

function normalizeZone(raw: any): ShippingZone {
  return {
    active: raw?.active === true,
    code: String(raw?.code ?? '').toUpperCase(),
    name: String(raw?.name ?? ''),
    publicId: String(raw?.publicId ?? ''),
    rates: Array.isArray(raw?.rates) ? raw.rates.map(normalizeRate) : [],
    states: Array.isArray(raw?.states)
      ? raw.states.map((state: unknown) => String(state).toUpperCase())
      : [],
  };
}

function unwrapZone(raw: any): ShippingZone {
  if (raw && typeof raw === 'object' && !('publicId' in raw)) {
    if (raw.data && typeof raw.data === 'object' && 'publicId' in raw.data) {
      return normalizeZone(raw.data);
    }
    if (raw.result && typeof raw.result === 'object' && 'publicId' in raw.result) {
      return normalizeZone(raw.result);
    }
  }
  return normalizeZone(raw);
}

export const adminShippingService = {
  async getShippingZones(
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<ShippingZone[]> {
    const raw = await apiFetch<any>(
      BASE,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapList(raw).map(normalizeZone);
  },

  async getShippingZoneById(
    zoneId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<ShippingZone> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(zoneId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapZone(raw);
  },

  async createShippingZone(
    payload: ShippingZoneRequest,
    token?: string | null,
  ): Promise<ShippingZone> {
    const raw = await apiFetch<any>(
      BASE,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapZone(raw);
  },

  async updateShippingZone(
    zoneId: string,
    payload: ShippingZoneRequest,
    token?: string | null,
  ): Promise<ShippingZone> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(zoneId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapZone(raw);
  },

  async deleteShippingZone(
    zoneId: string,
    token?: string | null,
  ): Promise<void> {
    await apiFetch<void>(
      `${BASE}/${encodeURIComponent(zoneId)}`,
      { method: 'DELETE' },
      token ?? undefined,
    );
  },

  async updateShippingZoneRates(
    zoneId: string,
    serviceLevel: ShippingServiceLevel,
    payload: ShippingSlabsRequest,
    token?: string | null,
  ): Promise<ShippingZone> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(zoneId)}/rates/${serviceLevel}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapZone(raw);
  },
};
