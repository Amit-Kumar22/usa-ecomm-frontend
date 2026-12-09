import { apiFetch } from '../../lib/api';
import type {
  PublicPageDetail,
  PublicPageSummary,
  PublicStoreInfo,
} from '../../types/store.types';

const FOOTER_CACHE_TTL_MS = 60 * 1000;

let pagesCache: { data: PublicPageSummary[]; timestamp: number } | null = null;
let pagesInFlight: Promise<PublicPageSummary[]> | null = null;

export function invalidatePublicPagesCache() {
  pagesCache = null;
}

let storeCache: { data: PublicStoreInfo; timestamp: number } | null = null;
let storeInFlight: Promise<PublicStoreInfo> | null = null;

function isPublishedPageSummary(page: unknown): page is PublicPageSummary {
  if (!page || typeof page !== 'object') return false;
  const p = page as Partial<PublicPageSummary>;
  return Boolean(p.exists === true && p.published === true && p.slug && p.title);
}

export async function getPublicPages(force = false): Promise<PublicPageSummary[]> {
  const isServer = typeof window === 'undefined';

  if (!isServer && !force && pagesCache && Date.now() - pagesCache.timestamp < FOOTER_CACHE_TTL_MS) {
    return pagesCache.data;
  }
  if (!isServer && !force && pagesInFlight) {
    return pagesInFlight;
  }

  const requestOptions: RequestInit & { next?: { revalidate?: number } } = isServer
    ? { next: { revalidate: 60 } }
    : { cache: 'no-store' };

  const req = apiFetch<PublicPageSummary[]>('/api/v1/public/pages', requestOptions)
    .then((raw) => {
      const filtered = Array.isArray(raw) ? raw.filter(isPublishedPageSummary) : [];
      if (!isServer) {
        pagesCache = { data: filtered, timestamp: Date.now() };
      }
      return filtered;
    })
    .finally(() => {
      if (!isServer) pagesInFlight = null;
    });

  if (!isServer) pagesInFlight = req;
  return req;
}

export async function getPublicPageBySlug(slug: string): Promise<PublicPageDetail> {
  const safeSlug = encodeURIComponent(slug.trim());
  return apiFetch<PublicPageDetail>(`/api/v1/public/pages/${safeSlug}`, {
    cache: 'no-store',
  });
}

export async function getPublicStoreInfo(force = false): Promise<PublicStoreInfo> {
  const isServer = typeof window === 'undefined';

  if (!isServer && !force && storeCache && Date.now() - storeCache.timestamp < FOOTER_CACHE_TTL_MS) {
    return storeCache.data;
  }
  if (!isServer && !force && storeInFlight) {
    return storeInFlight;
  }

  const requestOptions: RequestInit & { next?: { revalidate?: number } } = isServer
    ? { next: { revalidate: 60 } }
    : { cache: 'no-store' };

  const req = apiFetch<PublicStoreInfo>('/api/v1/public/store', requestOptions)
    .then((data) => {
      const normalized: PublicStoreInfo = data && typeof data === 'object' ? data : {};
      if (!isServer) {
        storeCache = { data: normalized, timestamp: Date.now() };
      }
      return normalized;
    })
    .finally(() => {
      if (!isServer) storeInFlight = null;
    });

  if (!isServer) storeInFlight = req;
  return req;
}

export const publicStoreService = {
  getPublicPages,
  getPublicPageBySlug,
  getPublicStoreInfo,
};
