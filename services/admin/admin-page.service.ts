import { apiFetch } from '../../lib/api';
import type {
  AdminPage,
  AdminPageSummary,
  AdminPageUpdateRequest,
} from '../../types/page.types';

export async function getAdminPages(token?: string | null): Promise<AdminPageSummary[]> {
  const res = await apiFetch<AdminPageSummary[]>(
    '/api/v1/admin/pages',
    { cache: 'no-store' },
    token ?? undefined,
  );
  return Array.isArray(res) ? res : [];
}

export async function getAdminPageBySlug(
  slug: string,
  token?: string | null,
): Promise<AdminPage> {
  return apiFetch<AdminPage>(
    `/api/v1/admin/pages/${encodeURIComponent(slug)}`,
    { cache: 'no-store' },
    token ?? undefined,
  );
}

export async function updateAdminPage(
  slug: string,
  data: AdminPageUpdateRequest,
  token?: string | null,
): Promise<AdminPage> {
  return apiFetch<AdminPage>(
    `/api/v1/admin/pages/${encodeURIComponent(slug)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
    token ?? undefined,
  );
}

export const adminPageService = {
  getAdminPages,
  getAdminPageBySlug,
  updateAdminPage,
};
