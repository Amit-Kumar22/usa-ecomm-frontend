'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  SlidersHorizontal,
  X,
} from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import ProductGrid from './ProductGrid';
import CatalogFilters from './CatalogFilters';
import type { CatalogCollectionOption, CatalogFilterValues } from './CatalogFilters';
import ActiveFilters from './ActiveFilters';
import type { ActiveFilterChip } from './ActiveFilters';
import CatalogPagination from './CatalogPagination';
import { PUBLIC_PRODUCT_GENDERS, publicProductService } from '../../services/public/public-product.service';
import type {
  PublicCatalogFilters,
  PublicProductGender,
  PublicProductQuery,
  PublicProductSort,
  PublicProductType,
} from '../../services/public/public-product.service';
import { publicCategoryService } from '../../services/public/public-category.service';
import { categoryHref, findCategoryPath, flattenCategories, humanizeSlug } from '../../lib/catalog';
import type { CategoryNode } from '../../types/category.types';
import type { HomeFeed, ProductSummary } from '../../types/product.types';

export interface CatalogBreadcrumb {
  label: string;
  href?: string;
}

interface CatalogListingProps {
  mode: 'shop' | 'category' | 'collection';
  title?: string;
  description?: string;
  breadcrumbs?: CatalogBreadcrumb[];
  lockedCategory?: string;
  lockedCollection?: string;
  heroImage?: string | null;
}

// '' = no sort sent: the API then uses relevance for a search, the collection's
// own order inside a collection, and popularity otherwise.
const SORT_OPTIONS: Array<{ value: PublicProductSort; label: string }> = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'featured', label: 'Featured' },
];

const SORT_VALUES = SORT_OPTIONS.map((s) => s.value);
const SIZE_OPTIONS = [12, 24, 48];

function parseNumber(value: string | null): number | undefined {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function parseProductType(value: string | null): PublicProductType | undefined {
  const normalized = value?.toLowerCase();
  return normalized === 'food' || normalized === 'apparel' ? normalized : undefined;
}

function parseGender(value: string | null): PublicProductGender | undefined {
  const normalized = value?.toUpperCase();
  return PUBLIC_PRODUCT_GENDERS.find((gender) => gender === normalized);
}

function catalogQueryFromParams(
  paramsKey: string,
  lockedCategory?: string,
  lockedCollection?: string,
): PublicProductQuery {
  const params = new URLSearchParams(paramsKey);
  const sizeValue = Number(params.get('size') || '12');
  const pageValue = Number(params.get('page') || '0');
  const sortValue = SORT_OPTIONS.find((option) => option.value === params.get('sort'))?.value;
  const vegValue = params.get('veg');
  const inStockValue = params.get('inStock');

  return {
    q: params.get('q')?.trim() || undefined,
    category: lockedCategory || params.get('category') || undefined,
    collection: lockedCollection || params.get('collection') || undefined,
    minPrice: parseNumber(params.get('minPrice')),
    maxPrice: parseNumber(params.get('maxPrice')),
    tags: params.getAll('tags').filter(Boolean),
    veg: vegValue === 'true' ? true : vegValue === 'false' ? false : undefined,
    inStock: inStockValue === 'true' ? true : inStockValue === 'false' ? false : undefined,
    type: parseProductType(params.get('type')),
    sizes: params.getAll('sizes').filter(Boolean),
    colours: params.getAll('colours').filter(Boolean),
    // `fabric` is the old URL key; keep reading it so saved links still work.
    fabrics: Array.from(new Set([...params.getAll('fabrics'), ...params.getAll('fabric')].filter(Boolean))),
    gender: parseGender(params.get('gender')),
    sort: sortValue,
    page: Number.isFinite(pageValue) && pageValue >= 0 ? Math.floor(pageValue) : 0,
    size: [12, 24, 48].includes(sizeValue) ? sizeValue : 12,
  };
}

const EMPTY_APPAREL_FACETS: PublicCatalogFilters = { sizes: [], colours: [], fabrics: [] };

export default function CatalogListing({
  mode,
  breadcrumbs,
  lockedCategory,
  lockedCollection,
}: CatalogListingProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get('q') || '';
  const searchQuery = q.trim();
  const isSearch = Boolean(searchQuery);
  const queryCategory = searchParams.get('category') || '';
  const queryCollection = searchParams.get('collection') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const tags = useMemo(() => searchParams.getAll('tags').filter(Boolean), [searchParams]);
  const vegParam = searchParams.get('veg');
  const veg = vegParam === 'true' || vegParam === 'false' ? vegParam : '';
  const inStock = searchParams.get('inStock') === 'true';

  const sortParam = (searchParams.get('sort') || '') as PublicProductSort;
  const sort: PublicProductSort | '' = SORT_VALUES.includes(sortParam) ? sortParam : '';
  const pageRaw = Number(searchParams.get('page') || '0');
  const page = Number.isFinite(pageRaw) && pageRaw >= 0 ? Math.floor(pageRaw) : 0;
  const sizeRaw = Number(searchParams.get('size') || '12');
  const size = SIZE_OPTIONS.includes(sizeRaw) ? sizeRaw : 12;

  const category = lockedCategory || queryCategory;
  const collection = lockedCollection || queryCollection;

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [categoriesTree, setCategoriesTree] = useState<CategoryNode[]>([]);
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [apparelFacets, setApparelFacets] = useState<PublicCatalogFilters>(EMPTY_APPAREL_FACETS);
  const [apparelFacetsLoading, setApparelFacetsLoading] = useState(false);
  const [apparelFacetsError, setApparelFacetsError] = useState('');
  const [apparelFacetsReloadKey, setApparelFacetsReloadKey] = useState(0);
  const requestId = useRef(0);
  const apparelFacetsRequestId = useRef(0);

  useEffect(() => {
    if (!filtersOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [filtersOpen]);

  useEffect(() => {
    let cancelled = false;
    publicCategoryService
      .tree()
      .then((tree) => {
        if (!cancelled) setCategoriesTree(Array.isArray(tree) ? tree : []);
      })
      .catch(() => {});
    publicProductService
      .home()
      .then((data) => {
        if (cancelled || !data) return;
        setHome(data);
        const found = new Set<string>();
        (data.bestSellers || []).forEach((p) => (p.tags || []).forEach((t) => found.add(t)));
        (data.collections || []).forEach((col) =>
          (col.products || []).forEach((p) => (p.tags || []).forEach((t) => found.add(t))),
        );
        if (found.size > 0) {
          setKnownTags((prev) => Array.from(new Set(prev.concat(Array.from(found)))).sort());
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const paramsKey = searchParams.toString();
  const catalogQuery = useMemo(
    () => catalogQueryFromParams(paramsKey, lockedCategory, lockedCollection),
    [paramsKey, lockedCategory, lockedCollection],
  );
  const isApparel = catalogQuery.type === 'apparel';
  const isFoodOnly = catalogQuery.type === 'food';
  const sizes = catalogQuery.sizes ?? [];
  const colours = catalogQuery.colours ?? [];
  const fabrics = catalogQuery.fabrics ?? [];
  const gender = catalogQuery.gender ?? '';

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    publicProductService
      .list(catalogQuery)
      .then((res) => {
        if (id !== requestId.current) return;
        const content: ProductSummary[] = Array.isArray(res?.content) ? res.content : [];
        setProducts(content);
        setTotalElements(res?.totalElements ?? content.length);
        setTotalPages(res?.totalPages ?? 0);
        const found = new Set<string>();
        content.forEach((p) => (p.tags || []).forEach((t) => found.add(t)));
        if (found.size > 0) {
          setKnownTags((prev) => Array.from(new Set(prev.concat(Array.from(found)))).sort());
        }
      })
      .catch((err: unknown) => {
        if (id !== requestId.current) return;
        setError(err instanceof Error ? err.message : 'Failed to load products');
        setProducts([]);
        setTotalElements(0);
        setTotalPages(0);
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
    return () => {
      if (requestId.current === id) requestId.current += 1;
    };
  }, [catalogQuery, reloadKey]);

  // Size / colour / fabric options come from GET /catalog/filters with the same
  // combined query. Food-only listings have none, so skip the request there.
  useEffect(() => {
    if (isFoodOnly) {
      setApparelFacets(EMPTY_APPAREL_FACETS);
      setApparelFacetsLoading(false);
      setApparelFacetsError('');
      return;
    }

    const id = ++apparelFacetsRequestId.current;
    setApparelFacetsLoading(true);
    setApparelFacetsError('');
    publicProductService
      .filters(catalogQuery)
      .then((facets) => {
        if (id === apparelFacetsRequestId.current) setApparelFacets(facets);
      })
      .catch((requestError: unknown) => {
        if (id !== apparelFacetsRequestId.current) return;
        setApparelFacetsError(
          requestError instanceof Error ? requestError.message : 'Could not load apparel filters.',
        );
      })
      .finally(() => {
        if (id === apparelFacetsRequestId.current) {
          setApparelFacetsLoading(false);
        }
      });
    return () => {
      if (apparelFacetsRequestId.current === id) apparelFacetsRequestId.current += 1;
    };
  }, [catalogQuery, isFoodOnly, apparelFacetsReloadKey]);

  const updateParams = useCallback(
    (updates: Record<string, string | string[] | null>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        params.delete(key);
        if (key === 'fabrics') params.delete('fabric');
        if (value === null || value === undefined || value === '') return;
        if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
        else params.set(key, String(value));
      });
      if (resetPage && !('page' in updates)) params.set('page', '0');
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [searchParams, router, pathname],
  );

  const clearAll = useCallback(() => {
    const params = new URLSearchParams();
    if (catalogQuery.type) params.set('type', catalogQuery.type);
    if (sort) params.set('sort', sort);
    if (size !== 12) params.set('size', String(size));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [catalogQuery.type, sort, size, router, pathname]);

  // Apparel filters show for clothing listings, and for mixed listings (no type
  // chosen) whenever the current results include clothing options.
  const hasApparelFacets =
    apparelFacets.sizes.length > 0 || apparelFacets.colours.length > 0 || apparelFacets.fabrics.length > 0;
  const showApparelFilters =
    isApparel || (!isFoodOnly && (hasApparelFacets || sizes.length > 0 || colours.length > 0 || fabrics.length > 0 || Boolean(catalogQuery.gender)));
  const showDietFilter = !isApparel;

  const flatCategories = useMemo(() => flattenCategories(categoriesTree), [categoriesTree]);

  const collectionOptions: CatalogCollectionOption[] = useMemo(
    () => (home?.collections || []).map((c) => ({ slug: c.slug, name: c.name })),
    [home],
  );

  const hasFilters = Boolean(
    q ||
      (!lockedCategory && queryCategory) ||
      (!lockedCollection && queryCollection) ||
      minPrice ||
      maxPrice ||
      tags.length > 0 ||
      veg ||
      inStock ||
      sizes.length > 0 ||
      colours.length > 0 ||
      fabrics.length > 0 ||
      gender,
  );

  const categoryName =
    flatCategories.find((c) => c.slug === queryCategory)?.name || humanizeSlug(queryCategory);
  const collectionName =
    collectionOptions.find((c) => c.slug === queryCollection)?.name || humanizeSlug(queryCollection);

  const chips: ActiveFilterChip[] = [];
  if (q) chips.push({ key: 'q', label: `"${q}"`, onRemove: () => updateParams({ q: null }) });
  if (!lockedCategory && queryCategory) {
    chips.push({
      key: 'category',
      label: `Category: ${categoryName}`,
      onRemove: () => updateParams({ category: null }),
    });
  }
  if (!lockedCollection && queryCollection) {
    chips.push({
      key: 'collection',
      label: `Collection: ${collectionName}`,
      onRemove: () => updateParams({ collection: null }),
    });
  }
  if (minPrice || maxPrice) {
    chips.push({
      key: 'price',
      label: `Price: ${minPrice ? `$${minPrice}` : '$0'} - ${maxPrice ? `$${maxPrice}` : 'Any'}`,
      onRemove: () => updateParams({ minPrice: null, maxPrice: null }),
    });
  }
  if (veg) {
    chips.push({
      key: 'veg',
      label: veg === 'true' ? 'Vegetarian' : 'Non-vegetarian',
      onRemove: () => updateParams({ veg: null }),
    });
  }
  if (inStock) {
    chips.push({ key: 'inStock', label: 'In stock', onRemove: () => updateParams({ inStock: null }) });
  }
  sizes.forEach((value) => {
    chips.push({
      key: `size-${value}`,
      label: `Size: ${value}`,
      onRemove: () => updateParams({ sizes: sizes.filter((sizeValue) => sizeValue !== value) }),
    });
  });
  colours.forEach((value) => {
    chips.push({
      key: `colour-${value}`,
      label: `Colour: ${value}`,
      onRemove: () => updateParams({ colours: colours.filter((colourValue) => colourValue !== value) }),
    });
  });
  fabrics.forEach((value) => {
    chips.push({
      key: `fabric-${value}`,
      label: `Fabric: ${value}`,
      onRemove: () => updateParams({ fabrics: fabrics.filter((fabricValue) => fabricValue !== value) }),
    });
  });
  if (gender) {
    chips.push({
      key: 'gender',
      label: `Gender: ${gender}`,
      onRemove: () => updateParams({ gender: null }),
    });
  }
  tags.forEach((t) => {
    chips.push({
      key: `tag-${t}`,
      label: `#${t}`,
      onRemove: () => updateParams({ tags: tags.filter((x) => x !== t) }),
    });
  });

  const filterValues: CatalogFilterValues = {
    q,
    category,
    collection: queryCollection,
    minPrice,
    maxPrice,
    tags,
    veg,
    inStock,
    type: catalogQuery.type ?? '',
    sizes,
    colours,
    fabrics,
    gender,
  };

  const displayBreadcrumbs = isSearch
    ? [{ label: 'Home', href: '/' }, { label: 'Search' }]
    : breadcrumbs;

  return (
    <main className="catalog-page">
      <StoreHeader
        showSubNav
        initialQuery={q}
        onSearchSubmit={(nextQ) => updateParams({ q: nextQ || null })}
      />

      {displayBreadcrumbs && displayBreadcrumbs.length > 0 && (
        <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
          {displayBreadcrumbs.map((crumb, i) => (
            <React.Fragment key={`${crumb.label}-${i}`}>
              {i > 0 && <span className="crumb-sep">/</span>}
              {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
            </React.Fragment>
          ))}
        </nav>
      )}

      <section className={`listing-content wrap is-plp${isSearch ? ' is-search' : ''}`}>
        <div className="listing-controls">
          {mode === 'shop' && !isSearch && categoriesTree.length > 0 && (
            <div className="catalog-cat-rail" aria-label="Shop by category">
              <button
                type="button"
                aria-pressed={!queryCategory}
                className={`catalog-cat-pill${!queryCategory ? ' active' : ''}`}
                onClick={() => updateParams({ category: null })}
              >
                All products
              </button>
              {categoriesTree.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  aria-pressed={queryCategory === c.slug}
                  className={`catalog-cat-pill${queryCategory === c.slug ? ' active' : ''}`}
                  onClick={() => updateParams({ category: c.slug })}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          <div className="listing-toolbar">
            <button
              type="button"
              className="filter-toggle"
              onClick={() => setFiltersOpen(true)}
              aria-label="Open filters"
              aria-expanded={filtersOpen}
              aria-controls="catalog-filter-drawer"
            >
              <SlidersHorizontal size={16} /> Filters
              {chips.length > 0 && <i className="filter-count">{chips.length}</i>}
            </button>
            <label className="sort-control">
              <span>Sort</span>
              <select value={sort} onChange={(e) => updateParams({ sort: e.target.value || null })}>
                <option value="">Recommended</option>
                {SORT_OPTIONS.filter((opt) => opt.value !== 'relevance' || isSearch || sort === 'relevance').map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="listing-layout">
          <aside
            id="catalog-filter-drawer"
            className={`category-sidebar catalog-filters${filtersOpen ? ' is-open' : ''}`}
            aria-label="Product filters"
            role={filtersOpen ? 'dialog' : undefined}
            aria-modal={filtersOpen ? true : undefined}
          >
            <div className="catalog-filters-head">
              <span>
                <SlidersHorizontal size={15} /> Filters
                {chips.length > 0 && <i className="filter-count">{chips.length}</i>}
              </span>
              <div className="catalog-filters-head-actions">
                {chips.length > 0 && (
                  <button type="button" className="filters-clear" onClick={clearAll}>
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="filters-close"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <CatalogFilters
              mode={mode}
              categories={flatCategories}
              collections={collectionOptions}
              availableTags={knownTags}
              values={filterValues}
              showApparelFilters={showApparelFilters}
              showDietFilter={showDietFilter}
              apparelFacets={apparelFacets}
              apparelFacetsLoading={apparelFacetsLoading}
              apparelFacetsError={apparelFacetsError}
              hasFilters={hasFilters}
              onSearch={(next) => updateParams({ q: next || null })}
              onCategoryChange={(slug) => {
                if (mode === 'category') {
                  const target = slug ? categoryHref(slug) : '/shop';
                  const params = new URLSearchParams(searchParams.toString());
                  params.delete('category');
                  params.set('page', '0');
                  const qs = params.toString();
                  router.push(qs ? `${target}?${qs}` : target);
                } else {
                  updateParams({ category: slug || null });
                }
              }}
              onCollectionChange={(slug) => updateParams({ collection: slug || null })}
              onTypeChange={(value) => {
                // Drop filters that cannot apply to the new type so they do not
                // silently empty the results.
                const updates: Record<string, string | string[] | null> = { type: value || null };
                if (value === 'food') Object.assign(updates, { sizes: null, colours: null, fabrics: null, gender: null });
                if (value === 'apparel') updates.veg = null;
                updateParams(updates);
              }}
              onPriceApply={(min, max) => updateParams({ minPrice: min || null, maxPrice: max || null })}
              onVegChange={(value) => updateParams({ veg: value || null })}
              onInStockChange={(value) => updateParams({ inStock: value ? 'true' : null })}
              onToggleTag={(tag) => {
                const next = tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag];
                updateParams({ tags: next.length ? next : null });
              }}
              onToggleSize={(value) => {
                const next = sizes.includes(value) ? sizes.filter((sizeValue) => sizeValue !== value) : [...sizes, value];
                updateParams({ sizes: next.length ? next : null });
              }}
              onToggleColour={(value) => {
                const next = colours.includes(value)
                  ? colours.filter((colourValue) => colourValue !== value)
                  : [...colours, value];
                updateParams({ colours: next.length ? next : null });
              }}
              onToggleFabric={(value) => {
                const next = fabrics.includes(value)
                  ? fabrics.filter((fabricValue) => fabricValue !== value)
                  : [...fabrics, value];
                updateParams({ fabrics: next.length ? next : null });
              }}
              onGenderChange={(value) => updateParams({ gender: value || null })}
              onRetryApparelFacets={() => setApparelFacetsReloadKey((key) => key + 1)}
              onClearAll={clearAll}
              onClose={() => setFiltersOpen(false)}
            />
          </aside>
          {filtersOpen && (
            <button
              type="button"
              className="catalog-filters-backdrop"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
            />
          )}

          <div className="catalog-results">
            <ActiveFilters chips={chips} onClearAll={clearAll} />

            {error ? (
              <div className="listing-state">
                <b>Could not load products</b>
                <span>{error}</span>
                <button type="button" className="btn ghost small" onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </button>
              </div>
            ) : (
              <ProductGrid
                products={products}
                loading={loading}
                skeletonCount={size > 12 ? 12 : size}
                gridClassName="listing-grid"
                emptyTitle={q ? `No results for "${q}"` : 'No products found'}
                emptyText="Try adjusting your filters or search for something else."
                emptyAction={
                  hasFilters ? (
                    <button type="button" className="btn ghost small" onClick={clearAll}>
                      Clear all filters
                    </button>
                  ) : (
                    <Link className="btn primary" href="/shop">Browse all products</Link>
                  )
                }
              />
            )}

            {!error && !loading && totalPages > 1 && (
              <CatalogPagination
                page={page}
                totalPages={totalPages}
                totalElements={totalElements}
                size={size}
                loading={loading}
                onPage={(next) => updateParams({ page: String(next) }, false)}
                onSize={(next) => updateParams({ size: String(next), page: '0' }, false)}
              />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
