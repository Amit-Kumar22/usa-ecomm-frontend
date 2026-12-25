import { apiFetch } from '../../lib/api';
import type { PreorderHold, PreorderHoldStatus } from '../../types/admin-orders.types';

const BASE = '/api/v1/admin/preorders';

function isHold(value: unknown): value is PreorderHold {
  return Boolean(value && typeof value === 'object' && typeof (value as PreorderHold).variantId === 'string');
}

export const adminPreorderService = {
  /** Pre-ordered units with this status: up to 500, oldest first. CONFIRMED is the server default. */
  async listOrders(status: PreorderHoldStatus, token?: string | null, signal?: AbortSignal): Promise<PreorderHold[]> {
    const query = new URLSearchParams({ status });
    const raw = await apiFetch<unknown>(`${BASE}/orders?${query.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
    return Array.isArray(raw) ? raw.filter(isHold) : [];
  },
};
