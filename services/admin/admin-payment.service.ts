import { apiFetch } from '../../lib/api';
import type { RefundLimit } from '../../lib/refund-limit';
import type {
  AdminPayment,
  PaginatedResponse,
  PaymentSearchParams,
  Refund,
  RefundRequestPayload,
} from '../../types/payment.types';

const URL = '/api/v1/admin/payments';

function buildQuery(params: PaymentSearchParams = {}): string {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.orderNumber?.trim()) qs.set('orderNumber', params.orderNumber.trim());
  if (params.paypalId?.trim()) qs.set('paypalId', params.paypalId.trim());
  qs.set('page', String(params.page ?? 0));
  qs.set('size', String(params.size ?? 20));
  const sort = params.sort?.length ? params.sort : ['createdAt,DESC'];
  sort.forEach((value) => qs.append('sort', value));
  return qs.toString();
}

export const adminPaymentService = {
  search: (params: PaymentSearchParams = {}, token?: string | null) =>
    apiFetch<PaginatedResponse<AdminPayment>>(
      `${URL}?${buildQuery(params)}`,
      { cache: 'no-store' },
      token ?? undefined,
    ),

  /** The largest refund the signed-in person may approve at a time (issues, returns and orders). */
  myRefundLimit: (token?: string | null) =>
    apiFetch<RefundLimit>('/api/v1/admin/refund-limits/me', { cache: 'no-store' }, token ?? undefined),

  refund: (
    orderId: string,
    payload: RefundRequestPayload,
    idempotencyKey: string,
    token?: string | null,
  ) =>
    apiFetch<Refund>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}/refunds`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Idempotency-Key': idempotencyKey },
      },
      token ?? undefined,
    ),
};
