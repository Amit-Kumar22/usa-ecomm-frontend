'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Heart, MapPin, Menu, Search, ShoppingBag, Star, X } from 'lucide-react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { publicProductService } from '../../services/public/public-product.service';
import { publicCategoryService } from '../../services/public/public-category.service';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { AuthNavbarLink } from '../../components/auth/AuthNavbarLink';
import ProductCard from '../../components/catalog/ProductCard';
import type { CategoryNode } from '../../types/category.types';

function flattenCategories(nodes: CategoryNode[], depth = 0): { slug: string; name: string; depth: number }[] {
  const out: { slug: string; name: string; depth: number }[] = [];
  for (const n of nodes || []) {
    out.push({ slug: n.slug, name: n.name, depth });
    if (n.children?.length) out.push(...flattenCategories(n.children, depth + 1));
  }
  return out;
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="listing-state"><b>Loading products...</b></div>}>
      <ProductsContent />
    </Suspense>
  );
}

function ProductsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { requireAuth, isAuthenticated } = useAuth();
  const { count: cartCount } = useCart();

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const collection = searchParams.get('collection') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const tags = searchParams.getAll('tags');
  const vegParam = searchParams.get('veg');
  const inStockParam = searchParams.get('inStock');
  const sort = searchParams.get('sort') || 'relevance';
  const page = Number(searchParams.get('page') || '0');
  const size = Number(searchParams.get('size') || '24');

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [categoriesTree, setCategoriesTree] = useState<CategoryNode[]>([]);
  const [qInput, setQInput] = useState(q);
  const [minInput, setMinInput] = useState(minPrice);
  const [maxInput, setMaxInput] = useState(maxPrice);
  const [menu, setMenu] = useState(false);

  useEffect(() => { setQInput(q); }, [q]);
  useEffect(() => { setMinInput(minPrice); }, [minPrice]);
  useEffect(() => { setMaxInput(maxPrice); }, [maxPrice]);

  useEffect(() => {
    publicCategoryService.tree().then(setCategoriesTree).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    publicProductService
      .list({
        q: q || undefined,
        category: category || undefined,
        collection: collection || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        tags: tags.length ? tags : undefined,
        veg: vegParam === null ? undefined : vegParam === 'true',
        inStock: inStockParam === 'true' ? true : undefined,
        sort: sort as any,
        page,
        size,
      })
      .then((res) => {
        setProducts(res?.content ?? []);
        setTotalElements(res?.totalElements ?? 0);
        setTotalPages(res?.totalPages ?? 0);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load products'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const flatCats = useMemo(() => flattenCategories(categoriesTree), [categoriesTree]);
  const availableTags = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => (p.tags || []).forEach((t: string) => set.add(t)));
    return Array.from(set).sort();
  }, [products]);

  const updateParams = (updates: Record<string, string | string[] | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      params.delete(k);
      if (v === null || v === undefined || v === '') return;
      if (Array.isArray(v)) v.forEach((val) => params.append(k, val));
      else params.set(k, String(v));
    });
    router.replace(`${pathname}?${params.toString()}`);
  };

  const clearAll = () => router.replace(pathname);

  const hasFilters = Boolean(q || category || collection || minPrice || maxPrice || tags.length || vegParam !== null || inStockParam);

  return (
    <main>
      <header className="site-header">
        <div className="topbar wrap">
          <button className="mobile-menu" onClick={() => setMenu(!menu)} aria-label="Open menu">{menu ? <X /> : <Menu />}</button>
          <div className="brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>BASKET</small></div></div>
          <div className="search" style={{ flex: 1 }}>
            <Search size={18} />
            <form onSubmit={(e) => { e.preventDefault(); updateParams({ q: qInput, page: '0' }); }} style={{ flex: 1, display: 'flex' }}>
              <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Search authentic Bihari foods..." style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent' }} />
            </form>
          </div>
          <div className="actions">
            <AuthNavbarLink />
            <Link className="bag" href="/cart" aria-label="Shopping cart"><ShoppingBag size={21} /><i>{cartCount}</i><span>Cart</span></Link>
          </div>
        </div>
      </header>

      <section className="listing-content wrap">
        <div className="listing-heading">
          <div>
            <p className="eyebrow">SHOP</p>
            <h2>Products <span>{totalElements} results</span></h2>
          </div>
        </div>

        <div className="listing-layout">
          <aside className="category-sidebar">
            <div className="sidebar-label">Filters</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div className="sidebar-label">Category</div>
                <select value={category} onChange={(e) => updateParams({ category: e.target.value || null, page: '0' })} style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }}>
                  <option value="">All categories</option>
                  {flatCats.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {'\u00A0'.repeat(c.depth * 2)}{c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="sidebar-label">Sort</div>
                <select value={sort} onChange={(e) => updateParams({ sort: e.target.value, page: '0' })} style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }}>
                  <option value="relevance">Relevance</option>
                  <option value="popular">Popular</option>
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="featured">Featured</option>
                </select>
              </div>

              <div>
                <div className="sidebar-label">Price (USD)</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input placeholder="Min" value={minInput} onChange={(e) => setMinInput(e.target.value)} style={{ width: '50%', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }} />
                  <input placeholder="Max" value={maxInput} onChange={(e) => setMaxInput(e.target.value)} style={{ width: '50%', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }} />
                </div>
                <button type="button" className="btn ghost small" style={{ marginTop: 6, width: '100%' }} onClick={() => updateParams({ minPrice: minInput || null, maxPrice: maxInput || null, page: '0' })}>
                  Apply
                </button>
              </div>

              <div>
                <div className="sidebar-label">Diet</div>
                <select value={vegParam ?? ''} onChange={(e) => updateParams({ veg: e.target.value || null, page: '0' })} style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }}>
                  <option value="">All</option>
                  <option value="true">Vegetarian</option>
                  <option value="false">Non-Vegetarian</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={inStockParam === 'true'} onChange={(e) => updateParams({ inStock: e.target.checked ? 'true' : null, page: '0' })} />
                  In stock only
                </label>
              </div>

              {availableTags.length > 0 && (
                <div>
                  <div className="sidebar-label">Tags</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {availableTags.map((t) => {
                      const active = tags.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          className={`btn ${active ? 'primary' : 'ghost'} small`}
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => {
                            const next = active ? tags.filter((x) => x !== t) : [...tags, t];
                            updateParams({ tags: next.length ? next : null, page: '0' });
                          }}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {hasFilters && (
                <button type="button" className="btn ghost small" onClick={clearAll} style={{ width: '100%' }}>
                  Clear all filters
                </button>
              )}
            </div>
          </aside>

          <div>
            {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

            {collection && (
              <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--muted)' }}>
                Collection: <b>{collection}</b>
              </div>
            )}

            {loading ? (
              <div className="listing-state"><b>Loading products...</b></div>
            ) : products.length === 0 ? (
              <div className="listing-state"><b>No products found.</b><span>Try adjusting your filters.</span></div>
            ) : (
              <div className="listing-grid">
                {products.map((p) => (
                  <ProductCard key={p.publicId || p.slug} product={p} />
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
              <div>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => updateParams({ page: String(page - 1) })}>Prev</button>
                <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => updateParams({ page: String(page + 1) })}>Next</button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
