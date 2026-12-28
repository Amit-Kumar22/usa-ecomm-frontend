import { apiFetch } from '../../lib/api';
import type { PageResponse } from '../../types/product.types';
import type {
  AdminUser,
  AdminUserListQuery,
  BlockUserRequest,
  CreateStaffUserRequest,
  UpdateUserRolesRequest,
} from '../../types/admin-user.types';

const BASE = '/api/v1/admin/users';

function unwrapPage(raw: any): any {
  if (raw && typeof raw === 'object' && !('content' in raw)) {
    if (raw.data && typeof raw.data === 'object' && 'content' in raw.data) return raw.data;
    if (raw.result && typeof raw.result === 'object' && 'content' in raw.result) return raw.result;
  }
  return raw;
}

function unwrapUser(raw: any): AdminUser {
  if (raw && typeof raw === 'object' && !('publicId' in raw)) {
    if (raw.data && typeof raw.data === 'object' && 'publicId' in raw.data) return raw.data as AdminUser;
    if (raw.result && typeof raw.result === 'object' && 'publicId' in raw.result) return raw.result as AdminUser;
  }
  return raw as AdminUser;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const adminUserService = {
  async list(
    params: AdminUserListQuery = {},
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<PageResponse<AdminUser>> {
    const query = new URLSearchParams();
    const q = params.q?.trim();
    if (q) query.set('q', q);
    if (params.status) query.set('status', params.status);
    if (params.role) query.set('role', params.role);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    const sort = params.sort?.length ? params.sort : ['createdAt,DESC'];
    sort.forEach((value) => query.append('sort', value));

    const raw = await apiFetch<any>(
      `${BASE}?${query.toString()}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    const pageRaw = unwrapPage(raw);
    return {
      content: Array.isArray(pageRaw?.content) ? pageRaw.content : [],
      page: toFiniteNumber(pageRaw?.page, params.page ?? 0),
      size: toFiniteNumber(pageRaw?.size, params.size ?? 20),
      totalElements: toFiniteNumber(pageRaw?.totalElements, 0),
      totalPages: toFiniteNumber(pageRaw?.totalPages, 0),
    };
  },

  async invite(
    data: CreateStaffUserRequest,
    token?: string | null,
  ): Promise<AdminUser> {
    const raw = await apiFetch<any>(
      BASE,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapUser(raw);
  },

  async getById(
    userId: string,
    token?: string | null,
    signal?: AbortSignal,
  ): Promise<AdminUser> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(userId)}`,
      { cache: 'no-store', signal },
      token ?? undefined,
    );
    return unwrapUser(raw);
  },

  async block(
    userId: string,
    data: BlockUserRequest,
    token?: string | null,
  ): Promise<AdminUser> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(userId)}/block`,
      { method: 'POST', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapUser(raw);
  },

  async unblock(userId: string, token?: string | null): Promise<AdminUser> {
    const raw = await apiFetch<any>(`${BASE}/${encodeURIComponent(userId)}/unblock`, { method: 'POST' }, token ?? undefined);
    return unwrapUser(raw);
  },

  async updateRoles(
    userId: string,
    data: UpdateUserRolesRequest,
    token?: string | null,
  ): Promise<AdminUser> {
    const raw = await apiFetch<any>(
      `${BASE}/${encodeURIComponent(userId)}/roles`,
      { method: 'PUT', body: JSON.stringify(data) },
      token ?? undefined,
    );
    return unwrapUser(raw);
  },
};
