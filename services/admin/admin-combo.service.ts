import { apiFetch } from '../../lib/api';
import type {
  Combo,
  ComboListParams,
  ComboListResponse,
  CreateComboRequest,
  UpdateComboRequest,
} from '../../types/combo.types';

const BASE = '/api/v1/admin/combos';

function emptyPage(size: number): ComboListResponse {
  return { content: [], page: 0, size, totalElements: 0, totalPages: 0 };
}

/** Search combos (today's prices). Sort fields: name, sortOrder, createdAt, validTo. */
export async function getCombos(params: ComboListParams = {}, token?: string | null): Promise<ComboListResponse> {
  const query = new URLSearchParams();
  if (params.q && params.q.trim()) query.set('q', params.q.trim());
  if (typeof params.active === 'boolean') query.set('active', String(params.active));
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  query.set('sort', params.sort || 'sortOrder,ASC');
  const res = await apiFetch<ComboListResponse | null>(`${BASE}?${query.toString()}`, { cache: 'no-store' }, token ?? undefined);
  return res && Array.isArray(res.content) ? res : emptyPage(params.size ?? 20);
}

export function getComboById(comboId: string, token?: string | null): Promise<Combo> {
  return apiFetch<Combo>(`${BASE}/${encodeURIComponent(comboId)}`, { cache: 'no-store' }, token ?? undefined);
}

export function createCombo(payload: CreateComboRequest, token?: string | null): Promise<Combo> {
  return apiFetch<Combo>(BASE, { method: 'POST', body: JSON.stringify(payload) }, token ?? undefined);
}

/** Replaces the combo. Orders already placed keep their discount. */
export function updateCombo(comboId: string, payload: UpdateComboRequest, token?: string | null): Promise<Combo> {
  return apiFetch<Combo>(
    `${BASE}/${encodeURIComponent(comboId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token ?? undefined,
  );
}

/** Soft delete; the combo stops applying at once. */
export function deleteCombo(comboId: string, token?: string | null): Promise<void> {
  return apiFetch<void>(`${BASE}/${encodeURIComponent(comboId)}`, { method: 'DELETE' }, token ?? undefined);
}

export const adminComboService = { getCombos, getComboById, createCombo, updateCombo, deleteCombo };
