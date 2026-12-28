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

/** What went wrong, in the shopper's terms; the API's own text can hold field names and trace ids. */
function listingErrorText(err: unknown): string {
  const status = (err as { status?: number } | null)?.status;
  if (status === 400) return 'Some of the selected filters or the sort order are not valid. Clear the filters and try again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status) return 'Something went wrong on our side. Please try again, or clear the filters.';
  return 'We couldn’t reach the store. Check your connection and try again.';
}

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
    q: params.get('q')?.trim().slice(0, 100) || undefined,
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

type ParamUpdates = Record<string, string | string[] | null>;

function applyParamUpdates(paramsKey: string, updates: ParamUpdates, resetPage = true): string {
  const params = new URLSearchParams(paramsKey);
  Object.entries(updates).forEach(([key, value]) => {
    params.delete(key);
    if (key === 'fabrics') params.delete('fabric');
    if (value === null || value === undefined || value === '') return;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, String(value));
  });
  if (resetPage && !('page' in updates)) params.set('page', '0');
  return params.toString();
}

/** Drops every filter but keeps the product type, sort order and page size. */
function clearedParams(query: PublicProductQuery): string {
  const params = new URLSearchParams();
  if (query.type) params.set('type', query.type);
  if (query.sort) params.set('sort', query.sort);
  if (query.size && query.size !== 12) params.set('size', String(query.size));
  return params.toString();
}

function filterValuesFromParams(paramsKey: string, query: PublicProductQuery): CatalogFilterValues {
  const params = new URLSearchParams(paramsKey);
  return {
    q: params.get('q') || '',
    category: query.category ?? '',
    collection: params.get('collection') || '',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    tags: query.tags ?? [],
    veg: query.veg === undefined ? '' : String(query.veg),
    inStock: query.inStock === true,
    type: query.type ?? '',
    sizes: query.sizes ?? [],
    colours: query.colours ?? [],
    fabrics: query.fabrics ?? [],
    gender: query.gender ?? '',
  };
}

function toggleValue(list: string[], value: string): string[] | null {
  const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  return next.length ? next : null;
}

const hrefWith = (path: string, paramsKey: string) => (paramsKey ? `${path}?${paramsKey}` : path);

/** Choices made in the mobile/tablet drawer, held back until "Apply Filters". */
interface FilterDraft {
  path: string;
  params: string;
  lockedCategory?: string;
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

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [correctedQuery, setCorrectedQuery] = useState('');
  const [categoriesTree, setCategoriesTree] = useState<CategoryNode[]>([]);
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const filterToggleRef = useRef<HTMLButtonElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [apparelFacets, setApparelFacets] = useState<PublicCatalogFilters>(EMPTY_APPAREL_FACETS);
  const [apparelFacetsLoading, setApparelFacetsLoading] = useState(false);
  const [apparelFacetsError, setApparelFacetsError] = useState('');
  const [apparelFacetsReloadKey, setApparelFacetsReloadKey] = useState(0);
  const requestId = useRef(0);
  const apparelFacetsRequestId = useRef(0);

  useEffect(() => {
    if (!filtersOpen) return;

    const drawer = drawerRef.current;
    const toggle = filterToggleRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawer?.querySelector<HTMLElement>('.filters-close')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
      if (event.key !== 'Tab' || !drawer) return;
      // Keep keyboard focus inside the open drawer.
      const focusable = drawer.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !drawer.contains(active))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (active === last || !drawer.contains(active))) {
        event.preventDefault();
        first?.focus();
      }
    };
    // At desktop width the panel is the sidebar, which filters straight away.
    const desktop = window.matchMedia('(min-width: 1025px)');
    const onDesktop = () => {
      if (desktop.matches) setFiltersOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onDesktop);
      toggle?.focus({ preventScroll: true });
    };
  }, [filtersOpen]);

  // Unapplied choices are dropped once the drawer has finished sliding out.
  useEffect(() => {
    if (filtersOpen || !draft) return;
    const timer = setTimeout(() => setDraft(null), 300);
    return () => clearTimeout(timer);
  }, [filtersOpen, draft]);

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

  // What the filter panel shows: the drawer's unapplied choices, or the live filters.
  const panelParams = draft ? draft.params : paramsKey;
  const panelCategory = draft ? draft.lockedCategory : lockedCategory;
  const panelQuery = useMemo(
    () => catalogQueryFromParams(panelParams, panelCategory, lockedCollection),
    [panelParams, panelCategory, lockedCollection],
  );
  const isDrafting = draft !== null;
  const isApparel = panelQuery.type === 'apparel';
  const isFoodOnly = panelQuery.type === 'food';

  // Back/forward while the drawer is open changes the listing under it.
  useEffect(() => {
    setFiltersOpen(false);
  }, [pathname, paramsKey]);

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
        setCorrectedQuery(content.length > 0 ? res?.correctedQuery ?? '' : '');
        const found = new Set<string>();
        content.forEach((p) => (p.tags || []).forEach((t) => found.add(t)));
        if (found.size > 0) {
          setKnownTags((prev) => Array.from(new Set(prev.concat(Array.from(found)))).sort());
        }
      })
      .catch((err: unknown) => {
        if (id !== requestId.current) return;
        setError(listingErrorText(err));
        setCorrectedQuery('');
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
    const load = () => publicProductService
      .filters(panelQuery)
      .then((facets) => {
        if (id === apparelFacetsRequestId.current) setApparelFacets(facets);
      })
      .catch(() => {
        if (id !== apparelFacetsRequestId.current) return;
        setApparelFacetsError('Could not load the clothing filters.');
      })
      .finally(() => {
        if (id === apparelFacetsRequestId.current) {
          setApparelFacetsLoading(false);
        }
      });
    // Drawer text fields update on every key press, so wait for a pause there.
    const timer = setTimeout(load, isDrafting ? 300 : 0);
    return () => {
      clearTimeout(timer);
      if (apparelFacetsRequestId.current === id) apparelFacetsRequestId.current += 1;
    };
    // isDrafting only sets the delay; opening the drawer must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelQuery, isFoodOnly, apparelFacetsReloadKey]);

  // An old link can point past the last page: show the last one instead of an empty list.
  useEffect(() => {
    if (loading || products.length > 0 || totalElements === 0 || page < totalPages || totalPages === 0) return;
    router.replace(hrefWith(pathname, applyParamUpdates(paramsKey, { page: String(totalPages - 1) }, false)));
  }, [loading, products.length, totalElements, totalPages, page, pathname, paramsKey, router]);

  const updateParams = useCallback(
    (updates: ParamUpdates, resetPage = true) => {
      router.push(hrefWith(pathname, applyParamUpdates(searchParams.toString(), updates, resetPage)));
    },
    [searchParams, router, pathname],
  );

  const clearAll = useCallback(() => {
    router.push(hrefWith(pathname, clearedParams(catalogQuery)));
  }, [catalogQuery, router, pathname]);

  /** Filter panel changes: held in the drawer's draft, applied at once in the sidebar. */
  const updateFilters = (updates: ParamUpdates) => {
    if (draft) setDraft({ ...draft, params: applyParamUpdates(draft.params, updates) });
    else updateParams(updates);
  };

  const openFilters = () => {
    setDraft({ path: pathname, params: paramsKey, lockedCategory });
    setFiltersOpen(true);
  };

  const resetDraft = () => {
    setDraft({ path: pathname, params: clearedParams(panelQuery), lockedCategory });
  };

  const applyDraft = () => {
    if (draft && (draft.path !== pathname || draft.params !== paramsKey)) {
      router.push(hrefWith(draft.path, draft.params));
    }
    setFiltersOpen(false);
  };

  // Apparel filters show for clothing listings, and for mixed listings (no type
  // chosen) whenever the current results include clothing options.
  const hasApparelFacets =
    apparelFacets.sizes.length > 0 || apparelFacets.colours.length > 0 || apparelFacets.fabrics.length > 0;
  const showApparelFilters =
    isApparel || (!isFoodOnly && (hasApparelFacets || Boolean(panelQuery.sizes?.length || panelQuery.colours?.length || panelQuery.fabrics?.length || panelQuery.gender)));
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

  const filterValues = filterValuesFromParams(panelParams, panelQuery);
  const draftCount = [
    filterValues.q,
    !panelCategory && filterValues.category,
    !lockedCollection && filterValues.collection,
    filterValues.minPrice || filterValues.maxPrice,
    filterValues.veg,
    filterValues.inStock,
    filterValues.gender,
    ...filterValues.tags,
    ...filterValues.sizes,
    ...filterValues.colours,
    ...filterValues.fabrics,
  ].filter(Boolean).length;

  const displayBreadcrumbs = isSearch
    ? [{ label: 'Home', href: '/' }, { label: 'Search' }]
    : breadcrumbs;

  return (
    <main className="catalog-page">
      <StoreHeader
        showSubNav
        initialQuery={q}
        // A header search covers the whole store, like its suggestions; the filter panel's box searches within this listing.
        onSearchSubmit={(nextQ) => {
          if (nextQ) router.push(`/shop?q=${encodeURIComponent(nextQ)}`);
          else updateParams({ q: null });
        }}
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
              ref={filterToggleRef}
              type="button"
              className="filter-toggle"
              onClick={openFilters}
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
            ref={drawerRef}
            id="catalog-filter-drawer"
            className={`category-sidebar catalog-filters${filtersOpen ? ' is-open' : ''}`}
            aria-label="Product filters"
            role={filtersOpen ? 'dialog' : undefined}
            aria-modal={filtersOpen ? true : undefined}
          >
            <div className="catalog-filters-head">
              <span>
                <SlidersHorizontal size={15} /> Filters
                {draftCount > 0 && <i className="filter-count">{draftCount}</i>}
              </span>
              <button
                type="button"
                className="filters-close"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X size={16} />
              </button>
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
              instant={!isDrafting}
              onSubmit={applyDraft}
              onSearch={(next) => updateFilters({ q: next || null })}
              onCategoryChange={(slug) => {
                if (mode === 'category') {
                  const target = slug ? categoryHref(slug) : '/shop';
                  const params = applyParamUpdates(panelParams, { category: null });
                  if (draft) setDraft({ path: target, params, lockedCategory: slug || undefined });
                  else router.push(hrefWith(target, params));
                } else {
                  updateFilters({ category: slug || null });
                }
              }}
              onCollectionChange={(slug) => updateFilters({ collection: slug || null })}
              onTypeChange={(value) => {
                // Drop filters that cannot apply to the new type so they do not
                // silently empty the results.
                const updates: ParamUpdates = { type: value || null };
                if (value === 'food') Object.assign(updates, { sizes: null, colours: null, fabrics: null, gender: null });
                if (value === 'apparel') updates.veg = null;
                updateFilters(updates);
              }}
              onPriceApply={(min, max) => updateFilters({ minPrice: min || null, maxPrice: max || null })}
              onVegChange={(value) => updateFilters({ veg: value || null })}
              onInStockChange={(value) => updateFilters({ inStock: value ? 'true' : null })}
              onToggleTag={(tag) => updateFilters({ tags: toggleValue(filterValues.tags, tag) })}
              onToggleSize={(value) => updateFilters({ sizes: toggleValue(filterValues.sizes, value) })}
              onToggleColour={(value) => updateFilters({ colours: toggleValue(filterValues.colours, value) })}
              onToggleFabric={(value) => updateFilters({ fabrics: toggleValue(filterValues.fabrics, value) })}
              onGenderChange={(value) => updateFilters({ gender: value || null })}
              onRetryApparelFacets={() => setApparelFacetsReloadKey((key) => key + 1)}
            />
            <div className="filter-mobile-actions">
              <button
                type="button"
                className="btn ghost small"
                onClick={resetDraft}
                disabled={draftCount === 0 && (!draft || draft.path === pathname)}
              >
                Reset Filters
              </button>
              <button type="button" className="btn primary small" onClick={applyDraft}>
                Apply Filters
              </button>
            </div>
          </aside>
          <div
            className={`catalog-filters-backdrop${filtersOpen ? ' is-open' : ''}`}
            onClick={() => setFiltersOpen(false)}
            aria-hidden="true"
          />

          <div className="catalog-results">
            <ActiveFilters chips={chips} onClearAll={clearAll} />

            {!loading && correctedQuery && (
              <p className="search-corrected" role="status">Showing results for <b>&ldquo;{correctedQuery}&rdquo;</b></p>
            )}

            {error ? (
              <div className="listing-state">
                <b>Could not load products</b>
                <span>{error}</span>
                <button type="button" className="btn ghost small" onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </button>
                {hasFilters && (
                  <button type="button" className="btn ghost small" onClick={clearAll}>Clear all filters</button>
                )}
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
