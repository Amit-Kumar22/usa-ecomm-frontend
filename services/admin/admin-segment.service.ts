import { apiFetch, apiFetchFile } from '../../lib/api';
import type {
  Segment,
  SegmentCouponsRequest,
  SegmentCustomerPage,
  SegmentPayload,
  SegmentPreviewResponse,
} from '../../types/admin-segment.types';

const BASE = '/api/v1/admin/segments';
const segmentPath = (id: string, suffix = '') => `${BASE}/${encodeURIComponent(id)}${suffix}`;

export const adminSegmentService = {
  /** A plain array, by name. */
  async getSegments(token?: string | null, signal?: AbortSignal): Promise<Segment[]> {
    const res = await apiFetch<Segment[] | null>(BASE, { cache: 'no-store', signal }, token ?? undefined);
    return Array.isArray(res) ? res : [];
  },

  getSegmentById(segmentId: string, token?: string | null, signal?: AbortSignal) {
    return apiFetch<Segment>(segmentPath(segmentId), { cache: 'no-store', signal }, token ?? undefined);
  },

  /** Counts matching customers; saves nothing. */
  async previewSegment(payload: SegmentPayload, token?: string | null, signal?: AbortSignal): Promise<SegmentPreviewResponse> {
    const res = await apiFetch<SegmentPreviewResponse>(`${BASE}/preview`, { method: 'POST', body: JSON.stringify(payload), signal }, token ?? undefined);
    return { customerCount: res.customerCount, sample: Array.isArray(res.sample) ? res.sample : [] };
  },

  /** 409 when the name is taken. */
  createSegment(payload: SegmentPayload, token?: string | null) {
    return apiFetch<Segment>(BASE, { method: 'POST', body: JSON.stringify(payload) }, token ?? undefined);
  },

  /** Send every field: a cleared rule goes as null. */
  updateSegment(segmentId: string, payload: SegmentPayload, token?: string | null) {
    return apiFetch<Segment>(segmentPath(segmentId), { method: 'PUT', body: JSON.stringify(payload) }, token ?? undefined);
  },

  deleteSegment(segmentId: string, token?: string | null) {
    return apiFetch<void>(segmentPath(segmentId), { method: 'DELETE' }, token ?? undefined);
  },

  async getSegmentCustomers(segmentId: string, params: { page?: number; size?: number }, token?: string | null, signal?: AbortSignal): Promise<SegmentCustomerPage> {
    const page = params.page ?? 0;
    const size = params.size ?? 20;
    const res = await apiFetch<Partial<SegmentCustomerPage> | null>(segmentPath(segmentId, `/customers?page=${page}&size=${size}`), { cache: 'no-store', signal }, token ?? undefined);
    const content = Array.isArray(res?.content) ? res.content : [];
    return {
      content,
      page: res?.page ?? page,
      size: res?.size ?? size,
      totalElements: res?.totalElements ?? content.length,
      totalPages: res?.totalPages ?? (content.length ? 1 : 0),
    };
  },

  /** Personal data: hand the blob straight to a download, never store or log it. */
  async exportSegmentCSV(segmentId: string, token?: string | null): Promise<Blob> {
    return (await apiFetchFile(segmentPath(segmentId, '/export'), { cache: 'no-store', headers: { Accept: 'text/csv, application/problem+json' } }, token ?? undefined)).blob;
  },

  /** Replaces the whole list. 400 for an unknown code. */
  updateSegmentCoupons(segmentId: string, payload: SegmentCouponsRequest, token?: string | null) {
    return apiFetch<Segment>(segmentPath(segmentId, '/coupons'), { method: 'PUT', body: JSON.stringify({ couponCodes: payload.couponCodes }) }, token ?? undefined);
  },
};
