import { apiFetch } from '../../lib/api';
import {
  normalizeCustomsFee,
  normalizeSalesTaxRule,
  normalizeSalesTaxRules,
} from '../../lib/duties';
import type {
  CustomsFeeConfig,
  SalesTaxRule,
  SalesTaxRuleRequest,
} from '../../types/duties.types';

const CUSTOMS_FEE_PATH = '/api/v1/admin/duties/customs-fee';
const SALES_TAX_RULES_PATH = '/api/v1/admin/sales-tax/rules';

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
