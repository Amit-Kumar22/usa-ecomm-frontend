import { apiFetch, apiFetchBlob } from '../../lib/api';
import { photoErrorFromBlob } from '../../lib/issue-photo';
import { normalizeIssuePage, unwrapAdminIssue } from '../../lib/issue-normalize';
import type {
  AdminIssue,
  IssueDecisionRequest,
  IssueListParams,
  IssuePage,
  IssueRefundRequest,
} from '../../types/issue.types';

const BASE = '/api/v1/admin/issues';

export const adminIssueService = {
  async getIssues(
    params: IssueListParams,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<IssuePage> {
    const page = params.page ?? 0;
    const size = params.size ?? 20;
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    query.set('page', String(page));
    query.set('size', String(size));

    const raw = await apiFetch<any>(
      `${BASE}?${query.toString()}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return normalizeIssuePage(raw, page, size);
  },

  async getIssueById(
    issueId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<AdminIssue> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(issueId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapAdminIssue(raw);
  },

  async getIssuePhoto(
    issueId: string,
    photoId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const blob = await apiFetchBlob(
      `${BASE}/${encodeURIComponent(issueId)}/photos/${encodeURIComponent(photoId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    const error = await photoErrorFromBlob(blob);
    if (error) throw new Error(error);
    return blob;
  },

  async approveIssueRefund(
    issueId: string,
    payload: IssueRefundRequest,
    token?: string | null,
  ): Promise<AdminIssue> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(issueId)}/refund`,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapAdminIssue(raw);
  },

  async rejectIssue(
    issueId: string,
    payload: IssueDecisionRequest,
    token?: string | null,
  ): Promise<AdminIssue> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(issueId)}/reject`,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapAdminIssue(raw);
  },

  /** SIZE_EXCHANGE reports only: holds stock for the requested sizes and re-queues the order. */
  async approveIssueExchange(
    issueId: string,
    payload: IssueDecisionRequest,
    token?: string | null,
  ): Promise<AdminIssue> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(issueId)}/exchange`,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapAdminIssue(raw);
  },

  async approveIssueReship(
    issueId: string,
    payload: IssueDecisionRequest,
    token?: string | null,
  ): Promise<AdminIssue> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(issueId)}/reship`,
      { method: 'POST', body: JSON.stringify(payload) },
      token ?? undefined,
    );
    return unwrapAdminIssue(raw);
  },
};
