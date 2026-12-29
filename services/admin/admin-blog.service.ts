import { apiFetch } from '../../lib/api';
import type { BlogPost, BlogPostListParams, BlogPostPage, BlogPostRequest } from '../../types/blog.types';

const BASE = '/api/v1/admin/blog/posts';
const postPath = (postId: string) => `${BASE}/${encodeURIComponent(postId)}`;

/** Articles and recipes, drafts included. Roles: ADMIN, SUPER_ADMIN. */
export const adminBlogService = {
  /** Sort fields: title, publishedAt, updatedAt, createdAt. */
  async list(params: BlogPostListParams = {}, token?: string | null): Promise<BlogPostPage> {
    const page = params.page ?? 0;
    const size = params.size ?? 20;
    const query = new URLSearchParams();
    if (params.q?.trim()) query.set('q', params.q.trim());
    if (params.kind) query.set('kind', params.kind);
    if (params.status) query.set('status', params.status);
    query.set('page', String(page));
    query.set('size', String(size));
    query.set('sort', params.sort || 'updatedAt,DESC');
    const res = await apiFetch<BlogPostPage | null>(`${BASE}?${query.toString()}`, { cache: 'no-store' }, token ?? undefined);
    return res && Array.isArray(res.content) ? res : { content: [], page, size, totalElements: 0, totalPages: 0 };
  },

  get(postId: string, token?: string | null, signal?: AbortSignal): Promise<BlogPost> {
    return apiFetch<BlogPost>(postPath(postId), { cache: 'no-store', signal }, token ?? undefined);
  },

  create(data: BlogPostRequest, token?: string | null): Promise<BlogPost> {
    return apiFetch<BlogPost>(BASE, { method: 'POST', body: JSON.stringify(data) }, token ?? undefined);
  },

  /** Replaces every field, so always send the whole post. A blank slug keeps the current one. */
  update(postId: string, data: BlogPostRequest, token?: string | null): Promise<BlogPost> {
    return apiFetch<BlogPost>(postPath(postId), { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined);
  },

  /** 204 without a body. */
  remove(postId: string, token?: string | null): Promise<void> {
    return apiFetch<void>(postPath(postId), { method: 'DELETE' }, token ?? undefined);
  },
};
