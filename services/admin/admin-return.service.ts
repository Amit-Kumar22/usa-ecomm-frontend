import { apiFetch, apiFetchBlob, apiUpload } from '../../lib/api';
import type {
  AdminReturn,
  AdminReturnPage,
  AdminReturnQuery,
  AdminReturnSettings,
  ReturnDecisionRequest,
  ReturnLabelUpload,
  ReturnRefundRequest,
  ReturnSettingsRequest,
} from '../../types/admin-return.types';

const BASE = '/api/v1/admin/returns';
const path = (returnId: string, suffix = '') => `${BASE}/${encodeURIComponent(returnId)}${suffix}`;

/** Only the note, and only when there is one. */
function decisionBody(payload?: ReturnDecisionRequest): string {
  const note = payload?.note?.trim();
  return JSON.stringify(note ? { note } : {});
}

export const adminReturnService = {
  /** GET /admin/returns — newest first, optional status filter. */
  getAdminReturns(params: AdminReturnQuery, token?: string | null, signal?: AbortSignal) {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    q.set('page', String(params.page ?? 0));
    q.set('size', String(params.size ?? 20));
    return apiFetch<AdminReturnPage>(`${BASE}?${q.toString()}`, { cache: 'no-store', signal }, token ?? undefined);
  },

  getAdminReturnDetails(returnId: string, token?: string | null, signal?: AbortSignal) {
    return apiFetch<AdminReturn>(path(returnId), { cache: 'no-store', signal }, token ?? undefined);
  },

  getAdminReturnSettings(token?: string | null) {
    return apiFetch<AdminReturnSettings>(`${BASE}/settings`, { cache: 'no-store' }, token ?? undefined);
  },

  /** PUT with every field (Swagger: "Send every field"). Fees apply to new requests. */
  updateAdminReturnSettings(payload: ReturnSettingsRequest, token?: string | null) {
    const body: ReturnSettingsRequest = {
      enabled: payload.enabled,
      windowDays: payload.windowDays,
      apparelReturnable: payload.apparelReturnable,
      foodReturnable: payload.foodReturnable,
      customerPaysReturnShipping: payload.customerPaysReturnShipping,
      returnShippingFee: payload.returnShippingFee,
      restockingFeePercent: payload.restockingFeePercent,
      storeCreditAllowed: payload.storeCreditAllowed,
      instructions: payload.instructions,
    };
    return apiFetch<AdminReturnSettings>(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(body) }, token ?? undefined);
  },

  /** REQUESTED -> APPROVED; the customer is told. 409 when not a new request. */
  approveReturn(returnId: string, payload: ReturnDecisionRequest, token?: string | null) {
    return apiFetch<AdminReturn>(path(returnId, '/approve'), { method: 'POST', body: decisionBody(payload) }, token ?? undefined);
  },

  /** Say why in the note. 409 when too late to reject. */
  rejectReturn(returnId: string, payload: ReturnDecisionRequest, token?: string | null) {
    return apiFetch<AdminReturn>(path(returnId, '/reject'), { method: 'POST', body: decisionBody(payload) }, token ?? undefined);
  },

  /**
   * POST /admin/returns/{id}/label — multipart with the optional `file` part. Swagger documents
   * carrier and trackingNumber as query parameters of this call, so they are sent there.
   * The browser sets the multipart boundary (no Content-Type header is set by hand).
   */
  uploadReturnLabel(returnId: string, upload: ReturnLabelUpload, token?: string | null) {
    const q = new URLSearchParams();
    if (upload.carrier?.trim()) q.set('carrier', upload.carrier.trim());
    if (upload.trackingNumber?.trim()) q.set('trackingNumber', upload.trackingNumber.trim());
    const form = new FormData();
    if (upload.file) form.append('file', upload.file, upload.file.name);
    const query = q.toString();
    return apiUpload<AdminReturn>(`${path(returnId, '/label')}${query ? `?${query}` : ''}`, form, token);
  },

  /** The label file (PDF or image) as a Blob; 404 when there is none. */
  downloadAdminReturnLabel(returnId: string, token?: string | null) {
    return apiFetchBlob(path(returnId, '/label'), { cache: 'no-store' }, token);
  },

  /** The items arrived (APPROVED or SHIPPED_BACK). Does not restock: use an inventory adjustment. */
  receiveReturn(returnId: string, payload: ReturnDecisionRequest, token?: string | null) {
    return apiFetch<AdminReturn>(path(returnId, '/receive'), { method: 'POST', body: decisionBody(payload) }, token ?? undefined);
  },

  /**
   * RECEIVED -> REFUNDED, to PayPal or store credit as the customer chose. amount is sent only when
   * given (else expectedRefund). 409 not received yet; 422 more than can be refunded.
   */
  refundReturn(returnId: string, payload: ReturnRefundRequest, token?: string | null) {
    const note = payload.note?.trim();
    const body: ReturnRefundRequest = {
      ...(typeof payload.amount === 'number' && Number.isFinite(payload.amount) ? { amount: payload.amount } : {}),
      ...(note ? { note } : {}),
    };
    return apiFetch<AdminReturn>(path(returnId, '/refund'), { method: 'POST', body: JSON.stringify(body) }, token ?? undefined);
  },
};
