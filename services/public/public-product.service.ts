import { apiFetch } from '../../lib/api';
import type { HomeFeed, PageResponse, ProductDetail, ProductSummary } from '../../types/product.types';

export type PublicProductSort = 'relevance' | 'popular' | 'newest' | 'price_asc' | 'price_desc' | 'featured';

export interface PublicProductQuery {
  q?: string;
  category?: string;
  collection?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  veg?: boolean;
  inStock?: boolean;
  sort?: PublicProductSort;
  page?: number;
  size?: number;
}

const HOME_CACHE_TTL_MS = 2 * 60 * 1000;
let homeCache: { data: HomeFeed; timestamp: number } | null = null;
let homeInFlight: Promise<HomeFeed> | null = null;

export const publicProductService = {
  list: (params: PublicProductQuery = {}) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.collection) qs.set('collection', params.collection);
    if (params.minPrice !== undefined && !Number.isNaN(params.minPrice)) qs.set('minPrice', String(params.minPrice));
    if (params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) qs.set('maxPrice', String(params.maxPrice));
    if (params.tags?.length) {
      params.tags.forEach((t) => qs.append('tags', t));
    }
    if (params.veg !== undefined) qs.set('veg', String(params.veg));
    if (params.inStock !== undefined) qs.set('inStock', String(params.inStock));
    if (params.sort) qs.set('sort', params.sort);
    qs.set('page', String(params.page ?? 0));
    qs.set('size', String(params.size ?? 24));
    return apiFetch<PageResponse<ProductSummary>>(`/api/v1/public/catalog/products?${qs.toString()}`, {
      cache: 'no-store',
    });
  },

  getBySlug: (slug: string) =>
    apiFetch<ProductDetail>(`/api/v1/public/catalog/products/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    }),

  related: (slug: string) =>
    apiFetch<ProductSummary[]>(`/api/v1/public/catalog/products/${encodeURIComponent(slug)}/related`, {
      cache: 'no-store',
    }),

  home: (force = false) => {
    if (!force && homeCache && Date.now() - homeCache.timestamp < HOME_CACHE_TTL_MS) {
      return Promise.resolve(homeCache.data);
    }
    if (!force && homeInFlight) return homeInFlight;
    homeInFlight = apiFetch<HomeFeed>('/api/v1/public/catalog/home', { cache: 'no-store' })
      .then((data) => {
        homeCache = { data, timestamp: Date.now() };
        return data;
      })
      .finally(() => {
        homeInFlight = null;
      });
    return homeInFlight;
  },
};
