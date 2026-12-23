import { apiFetch } from '../../lib/api';
import type { ExchangeRate, ExchangeRatePage, ExchangeRateRequest } from '../../types/exchange-rate.types';

const BASE = '/api/v1/admin/exchange-rates';

function toNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Accepts the documented page or the same page wrapped in data/result. */
function unwrapPage(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if ('content' in record) return record;
    for (const key of ['data', 'result']) {
      const inner = record[key];
      if (inner && typeof inner === 'object' && 'content' in (inner as object)) return inner as Record<string, unknown>;
    }
  }
  return {};
}

function isRate(value: unknown): value is ExchangeRate {
  return Boolean(value && typeof value === 'object' && typeof (value as ExchangeRate).id === 'string');
}

export const adminExchangeRateService = {
  /** Newest effective date first (server order). Requires ADMIN or SUPER_ADMIN. */
  async list(page = 0, size = 20, token?: string | null): Promise<ExchangeRatePage> {
    const query = new URLSearchParams({ page: String(page), size: String(size) });
    const raw = await apiFetch<unknown>(`${BASE}?${query.toString()}`, { cache: 'no-store' }, token ?? undefined);
    const pageRaw = unwrapPage(raw);
    const content = Array.isArray(pageRaw.content) ? pageRaw.content.filter(isRate) : [];
    return {
      content,
      page: toNumber(pageRaw.page, page),
      size: toNumber(pageRaw.size, size),
      totalElements: toNumber(pageRaw.totalElements, content.length),
      totalPages: toNumber(pageRaw.totalPages, content.length ? 1 : 0),
    };
  },

  /** Used from effectiveDate until the next rate. 409 when a rate from that date exists. */
  create(data: ExchangeRateRequest, token?: string | null): Promise<ExchangeRate> {
    return apiFetch<ExchangeRate>(BASE, { method: 'POST', body: JSON.stringify(data) }, token ?? undefined);
  },

  /** Reports made later use the new value. */
  update(rateId: string, data: ExchangeRateRequest, token?: string | null): Promise<ExchangeRate> {
    return apiFetch<ExchangeRate>(
      `${BASE}/${encodeURIComponent(rateId)}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    );
  },

  async remove(rateId: string, token?: string | null): Promise<void> {
    await apiFetch<unknown>(`${BASE}/${encodeURIComponent(rateId)}`, { method: 'DELETE' }, token ?? undefined);
  },
};
