import { apiFetch, apiFetchBlob, apiUpload } from '../lib/api';
import { photoErrorFromBlob } from '../lib/issue-photo';
import { normalizeIssueList, normalizeIssuePhoto, unwrapIssue } from '../lib/issue-normalize';
import type { CreateIssueRequest, Issue } from '../types/issue.types';

const ordersPath = '/api/v1/orders';

function orderIssuesPath(orderId: string): string {
  return `${ordersPath}/${encodeURIComponent(orderId)}/issues`;
}

export const orderIssueService = {
  async getIssues(
    orderId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<Issue[]> {
    const raw = await apiFetch<unknown>(
      orderIssuesPath(orderId),
      { cache: 'no-store', signal },
      token,
    );
    return normalizeIssueList(raw).sort((left, right) => {
      const leftTime = Date.parse(left.createdAt);
      const rightTime = Date.parse(right.createdAt);
      if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? 0 : 1;
      if (Number.isNaN(rightTime)) return -1;
      return rightTime - leftTime;
    });
  },

  async createIssue(
    orderId: string,
    payload: CreateIssueRequest,
    token?: string | null,
  ): Promise<Issue> {
    const raw = await apiFetch<unknown>(
      orderIssuesPath(orderId),
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
    return unwrapIssue(raw);
  },

  async uploadPhoto(
    orderId: string,
    file: File,
    token?: string | null,
  ): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    const raw = await apiUpload<unknown>(
      `${ordersPath}/${encodeURIComponent(orderId)}/issue-photos`,
      formData,
      token,
    );
    const photoId = normalizeIssuePhoto(raw);
    if (!photoId) throw new Error('The photo service did not return a photo identifier.');
    return photoId;
  },

  async getPhoto(
    orderId: string,
    photoId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const blob = await apiFetchBlob(
      `${ordersPath}/${encodeURIComponent(orderId)}/issue-photos/${encodeURIComponent(photoId)}`,
      { cache: 'no-store', signal },
      token,
    );
    const error = await photoErrorFromBlob(blob);
    if (error) throw new Error(error);
    return blob;
  },
};
