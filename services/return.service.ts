import { apiFetch, apiFetchBlob } from '../lib/api';
import type {
  CreateReturnRequest,
  ReturnEligibility,
  ReturnPage,
  ReturnRequestRecord,
  ReturnSettings,
  ReturnShippedRequest,
} from '../types/return.types';

const myReturnsPath = '/api/v1/me/returns';
const POLICY_TTL_MS = 60_000;

let policyCache: { at: number; value: ReturnSettings } | null = null;
let policyInFlight: Promise<ReturnSettings> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isReturn(value: unknown): value is ReturnRequestRecord {
  return isRecord(value) && typeof value.returnId === 'string';
}

function toPage(raw: unknown): ReturnPage {
  const value = isRecord(raw) ? raw : {};
  const content = Array.isArray(value.content) ? value.content.filter(isReturn) : [];
  return {
    content,
    page: typeof value.page === 'number' ? value.page : 0,
    size: typeof value.size === 'number' ? value.size : content.length,
    totalElements: typeof value.totalElements === 'number' ? value.totalElements : content.length,
    totalPages: typeof value.totalPages === 'number' ? value.totalPages : content.length ? 1 : 0,
  };
}

function expectReturn(raw: unknown): ReturnRequestRecord {
  if (!isReturn(raw)) throw new Error('The returns service sent an unexpected response.');
  return raw;
}

export const returnService = {
  /** Public return rules; enabled false means returns are off. Cached for a minute. */
  async policy(force = false): Promise<ReturnSettings> {
    if (!force && policyCache && Date.now() - policyCache.at < POLICY_TTL_MS) return policyCache.value;
    if (policyInFlight) return policyInFlight;
    policyInFlight = apiFetch<unknown>('/api/v1/public/returns/policy', { cache: 'no-store' }, null)
      .then((raw) => {
        const value = (isRecord(raw) ? raw : {}) as ReturnSettings;
        policyCache = { at: Date.now(), value };
        return value;
      })
      .finally(() => { policyInFlight = null; });
    return policyInFlight;
  },

  async eligibility(orderId: string, token?: string | null): Promise<ReturnEligibility> {
    const query = new URLSearchParams({ orderId });
    const raw = await apiFetch<unknown>(`${myReturnsPath}/eligibility?${query.toString()}`, { cache: 'no-store' }, token);
    const value = isRecord(raw) ? (raw as ReturnEligibility) : {};
    return { ...value, items: Array.isArray(value.items) ? value.items.filter(isRecord) : [] };
  },

  /** My returns, newest first. */
  async list(page = 0, size = 100, token?: string | null): Promise<ReturnPage> {
    const query = new URLSearchParams({ page: String(page), size: String(size) });
    return toPage(await apiFetch<unknown>(`${myReturnsPath}?${query.toString()}`, { cache: 'no-store' }, token));
  },

  async create(request: CreateReturnRequest, token?: string | null): Promise<ReturnRequestRecord> {
    return expectReturn(await apiFetch<unknown>(myReturnsPath, { method: 'POST', body: JSON.stringify(request) }, token));
  },

  async cancel(returnId: string, token?: string | null): Promise<ReturnRequestRecord> {
    return expectReturn(await apiFetch<unknown>(
      `${myReturnsPath}/${encodeURIComponent(returnId)}/cancel`,
      { method: 'POST' },
      token,
    ));
  },

  async markShipped(returnId: string, request: ReturnShippedRequest, token?: string | null): Promise<ReturnRequestRecord> {
    return expectReturn(await apiFetch<unknown>(
      `${myReturnsPath}/${encodeURIComponent(returnId)}/shipped`,
      { method: 'POST', body: JSON.stringify(request) },
      token,
    ));
  },

  /** PDF or image; only when hasLabel is true. */
  downloadLabel(returnId: string, token?: string | null): Promise<Blob> {
    return apiFetchBlob(`${myReturnsPath}/${encodeURIComponent(returnId)}/label`, { cache: 'no-store' }, token);
  },
};
