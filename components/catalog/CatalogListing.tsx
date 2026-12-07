'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  BadgeCheck,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import ProductGrid from './ProductGrid';
import CatalogFilters from './CatalogFilters';
import type { CatalogCollectionOption, CatalogFilterValues } from './CatalogFilters';
import ActiveFilters from './ActiveFilters';
import type { ActiveFilterChip } from './ActiveFilters';
import CatalogPagination from './CatalogPagination';
import { publicProductService } from '../../services/public/public-product.service';
import type { PublicProductSort } from '../../services/public/public-product.service';
import { publicCategoryService } from '../../services/public/public-category.service';
import { flattenCategories, humanizeSlug } from '../../lib/catalog';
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

export default function CatalogListing({
  mode,
  title,
  description,
  breadcrumbs,
  lockedCategory,
  lockedCollection,
  heroImage,
}: CatalogListingProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get('q') || '';
  const queryCategory = searchParams.get('category') || '';
  const queryCollection = searchParams.get('collection') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const tags = useMemo(() => searchParams.getAll('tags').filter(Boolean), [searchParams]);
  const vegParam = searchParams.get('veg');
  const veg = vegParam === 'true' || vegParam === 'false' ? vegParam : '';
  const inStock = searchParams.get('inStock') === 'true';

  const sortParam = (searchParams.get('sort') || 'relevance') as PublicProductSort;
  const sort = SORT_VALUES.includes(sortParam) ? sortParam : 'relevance';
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
  const requestId = useRef(0);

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

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    publicProductService
      .list({
        q: q || undefined,
        category: category || undefined,
        collection: collection || undefined,
        minPrice: parseNumber(minPrice),
        maxPrice: parseNumber(maxPrice),
        tags: tags.length ? tags : undefined,
        veg: veg === '' ? undefined : veg === 'true',
        inStock: inStock ? true : undefined,
        sort,
        page,
        size,
      })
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, category, collection, reloadKey]);

  const updateParams = useCallback(
    (updates: Record<string, string | string[] | null>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        params.delete(key);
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
    if (sort !== 'relevance') params.set('sort', sort);
    if (size !== 12) params.set('size', String(size));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [sort, size, router, pathname]);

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
      inStock,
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
  tags.forEach((t) => {
    chips.push({
      key: `tag-${t}`,
      label: `#${t}`,
      onRemove: () => updateParams({ tags: tags.filter((x) => x !== t) }),
    });
  });

  const filterValues: CatalogFilterValues = {
    q,
    category: queryCategory,
    collection: queryCollection,
    minPrice,
    maxPrice,
    tags,
    veg,
    inStock,
  };

  const headingTitle = title || (mode === 'shop' ? 'All Products' : humanizeSlug(category || collection));

  return (
    <main>
      <StoreHeader
        showSubNav
        initialQuery={q}
        onSearchSubmit={(nextQ) => updateParams({ q: nextQ || null })}
      />

      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, i) => (
            <React.Fragment key={`${crumb.label}-${i}`}>
              {i > 0 && <span className="crumb-sep">/</span>}
              {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
            </React.Fragment>
          ))}
        </nav>
      )}

      {mode !== 'shop' && (
        <section className={`catalog-hero${heroImage ? ' has-image' : ''}`}>
          {heroImage && <img className="catalog-hero-img" src={heroImage} alt="" aria-hidden />}
          <div className="catalog-hero-glow" aria-hidden />
          <div className="wrap catalog-hero-inner">
            <div className="catalog-hero-copy">
              <p className="eyebrow">{mode === 'category' ? 'Category' : 'Collection'}</p>
              <h1>{headingTitle}</h1>
              {description && <p className="catalog-hero-desc">{description}</p>}
              <div className="catalog-hero-meta">
                <span><BadgeCheck size={15} /> 100% authentic</span>
                <span><Truck size={15} /> Ships across the USA</span>
                <span><ShieldCheck size={15} /> Secure checkout</span>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className={`listing-content wrap${mode === 'shop' ? ' is-shop' : ''}`}>
        <div className="listing-heading">
          <div className="listing-heading-copy">
            <p className="listing-kicker">
              {mode === 'category' ? 'Category' : mode === 'collection' ? 'Collection' : 'Shop the collection'}
            </p>
            <h2>
              {headingTitle}
              <span className="listing-count">
                {totalElements} {totalElements === 1 ? 'product' : 'products'}
              </span>
            </h2>
            {mode === 'shop' && description && (
              <p className="listing-sub">{description}</p>
            )}
          </div>
          <div className="listing-toolbar">
            <button
              type="button"
              className="filter-toggle"
              onClick={() => setFiltersOpen(true)}
              aria-label="Open filters"
            >
              <SlidersHorizontal size={16} /> Filters
              {chips.length > 0 && <i className="filter-count">{chips.length}</i>}
            </button>
            <label className="sort-control">
              <span>Sort</span>
              <select value={sort} onChange={(e) => updateParams({ sort: e.target.value })}>
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="listing-layout">
          <aside
            className={`category-sidebar catalog-filters${filtersOpen ? ' is-open' : ''}`}
            aria-label="Product filters"
          >
            <div className="catalog-filters-head">
              <span><SlidersHorizontal size={15} /> Filters</span>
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
              hasFilters={hasFilters}
              onSearch={(next) => updateParams({ q: next || null })}
              onCategoryChange={(slug) => updateParams({ category: slug || null })}
              onCollectionChange={(slug) => updateParams({ collection: slug || null })}
              onPriceApply={(min, max) => updateParams({ minPrice: min || null, maxPrice: max || null })}
              onVegChange={(value) => updateParams({ veg: value || null })}
              onInStockChange={(value) => updateParams({ inStock: value ? 'true' : null })}
              onToggleTag={(tag) => {
                const next = tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag];
                updateParams({ tags: next.length ? next : null });
              }}
              onClearAll={clearAll}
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
