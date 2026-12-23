import { apiFetch } from '../../lib/api';
import {
  normalizeCustomsFee,
  normalizeDutyRate,
  normalizeDutyRates,
  normalizeSalesTaxRule,
  normalizeSalesTaxRules,
} from '../../lib/duties';
import type {
  CustomsFeeConfig,
  DutyRate,
  DutyRateRequest,
  SalesTaxRule,
  SalesTaxRuleRequest,
} from '../../types/duties.types';

const CUSTOMS_FEE_PATH = '/api/v1/admin/duties/customs-fee';
const SALES_TAX_RULES_PATH = '/api/v1/admin/sales-tax/rules';
const DUTY_RATES_PATH = '/api/v1/admin/duties/rates';

export const adminDutiesService = {
  getCustomsFee: async (token?: string | null): Promise<CustomsFeeConfig> => {
    const raw = await apiFetch<unknown>(CUSTOMS_FEE_PATH, { cache: 'no-store' }, token ?? undefined);
    return normalizeCustomsFee(raw);
  },

  updateCustomsFee: async (fee: number, token?: string | null): Promise<CustomsFeeConfig> => {
    const raw = await apiFetch<unknown>(
      CUSTOMS_FEE_PATH,
      { method: 'PUT', body: JSON.stringify({ fee }) },
      token ?? undefined,
    );
    const config = normalizeCustomsFee(raw);
    if (!config.configured) {
      throw new Error('The server did not confirm the customs fee update.');
    }
    return config;
  },

  /** GET /admin/duties/rates — every configured HS code rate. */
  getDutyRates: async (token?: string | null): Promise<DutyRate[]> => {
    const raw = await apiFetch<unknown>(DUTY_RATES_PATH, { cache: 'no-store' }, token ?? undefined);
    return normalizeDutyRates(raw);
  },

  /** POST /admin/duties/rates — 201 with the new rate; 409 DUTY_RATE_ALREADY_EXISTS for a duplicate HS code. */
  createDutyRate: async (payload: DutyRateRequest, token?: string | null): Promise<DutyRate> => {
    const raw = await apiFetch<unknown>(
      DUTY_RATES_PATH,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    const rate = normalizeDutyRate(raw);
    if (!rate) throw new Error('Unexpected response from the server while creating the duty rate.');
    return rate;
  },

  /** PUT /admin/duties/rates/{rateId} — existing orders keep the duties they were charged. */
  updateDutyRate: async (rateId: string, payload: DutyRateRequest, token?: string | null): Promise<DutyRate> => {
    const raw = await apiFetch<unknown>(
      `${DUTY_RATES_PATH}/${encodeURIComponent(rateId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    const rate = normalizeDutyRate(raw);
    if (!rate) throw new Error('Unexpected response from the server while updating the duty rate.');
    return rate;
  },

  /** DELETE /admin/duties/rates/{rateId} — 204 No Content. */
  deleteDutyRate: async (rateId: string, token?: string | null): Promise<void> => {
    await apiFetch<unknown>(
      `${DUTY_RATES_PATH}/${encodeURIComponent(rateId)}`,
      { method: 'DELETE' },
      token ?? undefined,
    );
  },

  getSalesTaxRules: async (token?: string | null): Promise<SalesTaxRule[]> => {
    const raw = await apiFetch<unknown>(
      SALES_TAX_RULES_PATH,
      { cache: 'no-store' },
      token ?? undefined,
    );
    return normalizeSalesTaxRules(raw);
  },

  upsertSalesTaxRule: async (
    stateCode: string,
    payload: SalesTaxRuleRequest,
    token?: string | null,
  ): Promise<SalesTaxRule> => {
    const code = stateCode.trim().toUpperCase();
    const raw = await apiFetch<unknown>(
      `${SALES_TAX_RULES_PATH}/${encodeURIComponent(code)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    const rule = normalizeSalesTaxRule(raw);
    if (!rule) {
      throw new Error('Unexpected response from the server while saving the sales tax rule.');
    }
    return rule;
  },
};
