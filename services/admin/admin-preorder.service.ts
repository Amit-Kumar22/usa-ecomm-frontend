import { apiFetch } from '../../lib/api';
import type { PreorderHold, PreorderHoldStatus } from '../../types/admin-orders.types';
import type { AdminPreorderVariant, PreorderAllocationResponse, PreorderSettingsRequest } from '../../types/admin-preorder.types';

const BASE = '/api/v1/admin/preorders';

function isHold(value: unknown): value is PreorderHold {
  return Boolean(value && typeof value === 'object' && typeof (value as PreorderHold).variantId === 'string');
}

function isPreorderVariant(value: unknown): value is AdminPreorderVariant {
  return Boolean(value && typeof value === 'object' && typeof (value as AdminPreorderVariant).variantId === 'string');
}

// One request at a time for the variants list, shared by the page and every variant editor.
let variantsInFlight: Promise<AdminPreorderVariant[]> | null = null;

export const adminPreorderService = {
  /** Pre-ordered units with this status: up to 500, oldest first. CONFIRMED is the server default. */
  async listOrders(status: PreorderHoldStatus, token?: string | null, signal?: AbortSignal): Promise<PreorderHold[]> {
    const query = new URLSearchParams({ status });
    const raw = await apiFetch<unknown>(`${BASE}/orders?${query.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
    return Array.isArray(raw) ? raw.filter(isHold) : [];
  },

  /** GET /admin/preorders/variants — variants with pre-order settings. */
  listVariants(token?: string | null): Promise<AdminPreorderVariant[]> {
    if (variantsInFlight) return variantsInFlight;
    variantsInFlight = apiFetch<unknown>(`${BASE}/variants`, { cache: 'no-store' }, token ?? undefined)
      .then((raw) => (Array.isArray(raw) ? raw.filter(isPreorderVariant) : []))
      .finally(() => { variantsInFlight = null; });
    return variantsInFlight;
  },

  /** PUT /admin/preorders/variants/{variantId} — every field is sent; lowering maxQuantity keeps placed orders. */
  updateVariant(variantId: string, body: PreorderSettingsRequest, token?: string | null): Promise<AdminPreorderVariant> {
    const payload: PreorderSettingsRequest = {
      enabled: body.enabled,
      maxQuantity: body.maxQuantity,
      note: body.note ?? '',
      ...(body.shipsOn ? { shipsOn: body.shipsOn } : {}),
    };
    return apiFetch<AdminPreorderVariant>(
      `${BASE}/variants/${encodeURIComponent(variantId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token ?? undefined,
    );
  },

  /** POST /admin/preorders/allocate — no body; oldest first, an order gets all its units or waits. */
  allocate(token?: string | null): Promise<PreorderAllocationResponse> {
    return apiFetch<PreorderAllocationResponse>(`${BASE}/allocate`, { method: 'POST' }, token ?? undefined);
  },
};
