import { apiFetch, apiUpload, apiUploadWithProgress, buildUrl } from '../../lib/api';
import type { MediaAsset } from '../../types/product.types';
import type {
  MediaCompleteResponse,
  PresignedUploadRequest,
  PresignedUploadResponse,
} from '../../types/media.types';

export const adminMediaService = {
  upload: (file: File, token?: string | null) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiUpload<MediaAsset>('/api/v1/admin/media', fd, token ?? undefined);
  },

  /** Same endpoint as upload(), with byte progress for progress bars. */
  uploadWithProgress: (
    file: File,
    token: string | null | undefined,
    onProgress: (loaded: number, total: number) => void,
    signal?: AbortSignal,
  ) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiUploadWithProgress<MediaAsset>('/api/v1/admin/media', fd, token ?? undefined, onProgress, signal);
  },

  get: (assetId: string, token?: string | null) =>
    apiFetch<MediaAsset>(`/api/v1/admin/media/${assetId}`, {}, token ?? undefined),

  complete: (assetId: string, token?: string | null) =>
    apiFetch<MediaCompleteResponse>(
      `/api/v1/admin/media/${assetId}/complete`,
      { method: 'POST' },
      token ?? undefined,
    ),

  presignedUpload: (data: PresignedUploadRequest, token?: string | null) =>
    apiFetch<PresignedUploadResponse>(
      '/api/v1/admin/media/presigned-uploads',
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    ),

  uploadToPresigned: async (init: PresignedUploadResponse, file: File) => {
    const url = init.uploadUrl || init.url;
    if (!url) throw new Error('Presigned upload URL missing.');

    const method = (init.method || (init.fields ? 'POST' : 'PUT')).toUpperCase();

    if (method === 'POST' && init.fields) {
      const fd = new FormData();
      Object.entries(init.fields).forEach(([k, v]) => fd.append(k, v));
      fd.append('file', file);
      const res = await fetch(url, { method: 'POST', body: fd });
      if (!res.ok) throw new Error(`Storage upload failed (${res.status})`);
      return;
    }

    const headers: Record<string, string> = { ...(init.headers || {}) };
    if (!headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = file.type || 'application/octet-stream';
    }
    const res = await fetch(url, { method: 'PUT', body: file, headers });
    if (!res.ok) throw new Error(`Storage upload failed (${res.status})`);
  },
};
