import { apiFetch, apiFetchWithHeaders } from '../../lib/api';
import type { DeliveryQuote, DeliveryQuoteParams } from '../../types/delivery-quote.types';
import type { HomeFeed, PageResponse, ProductDetail, ProductSummary, PublicPreorder } from '../../types/product.types';
import type { SearchSuggestions } from '../../types/search.types';

export type PublicProductSort = 'relevance' | 'popular' | 'newest' | 'price_asc' | 'price_desc' | 'featured';
export type PublicProductType = 'food' | 'apparel';
export const PUBLIC_PRODUCT_GENDERS = ['WOMEN', 'MEN', 'GIRLS', 'BOYS', 'UNISEX'] as const;
export type PublicProductGender = (typeof PUBLIC_PRODUCT_GENDERS)[number];

export interface PublicProductQuery {
  q?: string;
  category?: string;
  collection?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  veg?: boolean;
  inStock?: boolean;
  type?: PublicProductType;
  sizes?: string[];
  colours?: string[];
  /** Sent as `fabrics` (match any). */
  fabrics?: string[];
  gender?: PublicProductGender;
  sort?: PublicProductSort;
  page?: number;
  size?: number;
}

export interface ProductListResult extends PageResponse<ProductSummary> {
  /** From X-Search-Corrected-Query: what the API searched for instead of a misspelled q. */
  correctedQuery?: string;
}

export interface PublicCatalogFilterOption {
  value: string;
  count: number;
  hex?: string;
}

export interface PublicCatalogFilters {
  sizes: PublicCatalogFilterOption[];
  colours: PublicCatalogFilterOption[];
  fabrics: PublicCatalogFilterOption[];
}

const HOME_CACHE_TTL_MS = 2 * 60 * 1000;
let homeCache: { data: HomeFeed; timestamp: number } | null = null;
let homeInFlight: Promise<HomeFeed> | null = null;
const productListInFlight = new Map<string, Promise<ProductListResult>>();
const productFiltersInFlight = new Map<string, Promise<PublicCatalogFilters>>();

function shareInFlight<T>(requests: Map<string, Promise<T>>, key: string, request: () => Promise<T>): Promise<T> {
  const existing = requests.get(key);
  if (existing) return existing;

  const pending = request();
  requests.set(key, pending);
  pending.then(
    () => {
      if (requests.get(key) === pending) requests.delete(key);
    },
    () => {
      if (requests.get(key) === pending) requests.delete(key);
    },
  );
  return pending;
}

function catalogQueryString(params: PublicProductQuery): string {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.category && params.category !== 'All') qs.set('category', params.category);
  if (params.collection) qs.set('collection', params.collection);
  if (params.minPrice !== undefined && !Number.isNaN(params.minPrice)) qs.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) qs.set('maxPrice', String(params.maxPrice));
  const appendValues = (key: string, values?: string[]) => {
    Array.from(new Set(values ?? [])).forEach((value) => {
      if (value) qs.append(key, value);
    });
  };
  appendValues('tags', params.tags);
  if (params.veg !== undefined) qs.set('veg', String(params.veg));
  if (params.inStock !== undefined) qs.set('inStock', String(params.inStock));
  if (params.type) qs.set('type', params.type);
  appendValues('sizes', params.sizes);
  appendValues('colours', params.colours);
  appendValues('fabrics', params.fabrics);
  if (params.gender) qs.set('gender', params.gender);
  if (params.sort) qs.set('sort', params.sort);
  qs.set('page', String(params.page ?? 0));
  qs.set('size', String(params.size ?? 24));
  return qs.toString();
}

/** The API's correction, or undefined when it is missing or says the same as the search. */
function differentQuery(corrected: unknown, original?: string): string | undefined {
  const value = typeof corrected === 'string' ? corrected.trim() : '';
  return value && value.toLowerCase() !== (original ?? '').trim().toLowerCase() ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseFilterOptions(value: unknown, key: string): PublicCatalogFilterOption[] {
  if (!Array.isArray(value)) {
    throw new Error(`The catalog filters response has an invalid ${key} list.`);
  }
  return value.map((option) => {
    if (
      !isRecord(option)
      || typeof option.value !== 'string'
      || !option.value.trim()
      || typeof option.count !== 'number'
      || !Number.isInteger(option.count)
      || option.count < 0
    ) {
      throw new Error(`The catalog filters response contains an invalid ${key} option.`);
    }

    const hex = typeof option.hex === 'string' && /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(option.hex)
      ? option.hex
      : undefined;
    return { value: option.value, count: option.count, ...(hex ? { hex } : {}) };
  });
}

function parseCatalogFilters(value: unknown): PublicCatalogFilters {
  if (!isRecord(value)) {
    throw new Error('The catalog filters response was not a valid object.');
  }
  return {
    sizes: parseFilterOptions(value.sizes, 'sizes'),
    colours: parseFilterOptions(value.colours, 'colours'),
    fabrics: parseFilterOptions(value.fabrics, 'fabrics'),
  };
}

const PREORDER_CACHE_TTL_MS = 60 * 1000;
const preorderCache = new Map<string, { data: PublicPreorder[]; timestamp: number }>();
const preorderInFlight = new Map<string, Promise<PublicPreorder[]>>();

function isPublicPreorder(value: unknown): value is PublicPreorder {
  return Boolean(value && typeof value === 'object' && typeof (value as PublicPreorder).variantId === 'string');
}

export const publicProductService = {
  /**
   * GET /api/v1/public/preorders?product={slug}: one entry per variant with pre-order on,
   * empty when the product has none. Shared and cached briefly so a page asks once per product.
   */
  preorders: (slug: string, force = false): Promise<PublicPreorder[]> => {
    const key = slug.trim();
    if (!key) return Promise.resolve([]);
    const cached = preorderCache.get(key);
    if (!force && cached && Date.now() - cached.timestamp < PREORDER_CACHE_TTL_MS) return Promise.resolve(cached.data);
    const pending = preorderInFlight.get(key);
    if (!force && pending) return pending;
    const request = apiFetch<unknown>(`/api/v1/public/preorders?${new URLSearchParams({ product: key }).toString()}`, { cache: 'no-store' })
      .then((raw) => {
        const data = Array.isArray(raw) ? raw.filter(isPublicPreorder) : [];
        preorderCache.set(key, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        preorderInFlight.delete(key);
      });
    preorderInFlight.set(key, request);
    return request;
  },

  list: (params: PublicProductQuery = {}) => {
    const qs = catalogQueryString(params);
    const path = `/api/v1/public/catalog/products?${qs}`;
    return shareInFlight(productListInFlight, path, () =>
      apiFetchWithHeaders<PageResponse<ProductSummary>>(path, { cache: 'no-store' }).then(({ data, headers }): ProductListResult => ({
        ...data,
        correctedQuery: differentQuery(headers.get('x-search-corrected-query'), params.q),
      })),
    );
  },

  /** Search-as-you-type. Lists the API leaves out or malforms come back empty. */
  suggest: async (q: string, limit = 5, signal?: AbortSignal): Promise<SearchSuggestions> => {
    const qs = new URLSearchParams({ q, limit: String(limit) });
    const raw = await apiFetch<unknown>(`/api/v1/public/catalog/suggest?${qs.toString()}`, { cache: 'no-store', signal });
    const data = isRecord(raw) ? raw : {};
    const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
    const linkable = (item: unknown): boolean => isRecord(item) && Boolean(item.slug) && Boolean(item.name);
    return {
      query: q,
      correctedQuery: differentQuery(data.correctedQuery, q),
      completions: Array.from(new Set(list(data.completions).filter((term): term is string => typeof term === 'string' && Boolean(term.trim())))),
      categories: list(data.categories).filter(linkable) as SearchSuggestions['categories'],
      products: (list(data.products).filter(linkable) as ProductSummary[]).slice(0, limit),
    };
  },

  filters: (params: PublicProductQuery = {}) => {
    const qs = catalogQueryString(params);
    const path = `/api/v1/public/catalog/filters?${qs}`;
    return shareInFlight(productFiltersInFlight, path, () =>
      apiFetch<unknown>(path, { cache: 'no-store' }).then(parseCatalogFilters),
    );
  },

  getBySlug: (slug: string) =>
    apiFetch<ProductDetail>(`/api/v1/public/catalog/products/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    }),

  related: (slug: string) =>
    apiFetch<ProductSummary[]>(`/api/v1/public/catalog/products/${encodeURIComponent(slug)}/related`, {
      cache: 'no-store',
    }),

  /**
   * Up to 8 products most often bought with this one in paid orders, most frequent
   * first (refreshed hourly). An empty array means no data yet, not an error.
   */
  boughtTogether: (slug: string, signal?: AbortSignal) =>
    apiFetch<ProductSummary[]>(`/api/v1/public/catalog/products/${encodeURIComponent(slug)}/bought-together`, {
      cache: 'no-store',
      signal,
    }).then((res) => (Array.isArray(res) ? res : [])),

  /**
   * A guest's recently viewed products: at most 20 slugs, newest first. The API answers
   * in the same order and leaves out products that are no longer for sale.
   */
  bySlugs: (slugs: string[]) =>
    apiFetch<ProductSummary[] | null>(`/api/v1/public/catalog/products/by-slugs?slugs=${slugs.map(encodeURIComponent).join(',')}`, {
      cache: 'no-store',
    }).then((res) => (Array.isArray(res) ? res : [])),

  /**
   * GET /public/delivery-quote — delivery options for one variant to a US state (cheapest first).
   * Dates count business days from today, US Eastern. Empty options: the state is not served.
   */
  deliveryQuote: (params: DeliveryQuoteParams, signal?: AbortSignal) => {
    const qs = new URLSearchParams({
      variantId: params.variantId,
      quantity: String(params.quantity ?? 1),
      state: params.state.trim().toUpperCase(),
    });
    if (params.zip && params.zip.trim()) qs.set('zip', params.zip.trim());
    return apiFetch<DeliveryQuote>(`/api/v1/public/delivery-quote?${qs.toString()}`, { cache: 'no-store', signal });
  },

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
