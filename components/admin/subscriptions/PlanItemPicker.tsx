'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { formatMoney } from '../../../lib/catalog';
import { SUBSCRIPTION_LIMITS, isValidQuantity, type PlanFormItem } from '../../../lib/admin-subscriptions';
import type { AdminProduct, AdminProductSummary } from '../../../types/product.types';

interface Props {
  token: string | null;
  selected: PlanFormItem[];
  disabled?: boolean;
  onAdd: (item: PlanFormItem) => void;
}

const RESULTS = 8;
const errorText = (err: unknown, fallback: string) => {
  const status = (err as { status?: number } | null)?.status;
  return status === 403 ? 'You do not have permission to view products.' : fallback;
};

/** Search a product (admin catalog API), choose it, choose one of its variants, set a quantity and add it. */
export default function PlanItemPicker({ token, selected, disabled = false, onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  // The list API has no image, so each product shown is opened once; that also gives its variants.
  const [details, setDetails] = useState<Record<string, AdminProduct | 'error'>>({});
  const requested = useRef(new Set<string>());
  const [openId, setOpenId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState('1');

  useEffect(() => {
    if (!token) return undefined;
    let stale = false;
    setLoading(true);
    const load = async (summary: AdminProductSummary) => {
      if (requested.current.has(summary.publicId)) return;
      requested.current.add(summary.publicId);
      const detail = await adminProductService.get(summary.publicId, token).catch(() => 'error' as const);
      setDetails((prev) => ({ ...prev, [summary.publicId]: detail ?? 'error' }));
    };
    const timer = setTimeout(async () => {
      setError('');
      try {
        const res = await adminProductService.list({ q: query.slice(0, 100), page: 0, size: RESULTS, sort: 'name,ASC' }, token);
        if (stale) return;
        const found = res?.content ?? [];
        setProducts(found);
        setTotal(res?.totalElements ?? found.length);
        setLoading(false);
        const queue = [...found];
        const worker = async () => { for (let next = queue.shift(); next && !stale; next = queue.shift()) await load(next); };
        void Promise.all([worker(), worker(), worker(), worker()]);
      } catch (err) {
        if (stale) return;
        setProducts([]);
        setError(errorText(err, 'Products could not be loaded.'));
        setLoading(false);
      }
    }, query ? 300 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [query, token, attempt]);

  const open = products.find((product) => product.publicId === openId) ?? null;
  const detail = open ? details[open.publicId] : undefined;
  const full = selected.length >= SUBSCRIPTION_LIMITS.itemsMax;
  const added = new Set(selected.map((item) => item.variantId));
  const imageOf = (product: AdminProductSummary) => {
    const d = details[product.publicId];
    return product.imageUrl || (d && d !== 'error' ? d.images?.[0]?.url : null) || null;
  };

  const choose = (product: AdminProductSummary) => {
    setOpenId(openId === product.publicId ? null : product.publicId);
    setVariantId('');
    setQuantity('1');
    if (details[product.publicId] === 'error') retryDetail(product);
  };

  const retryDetail = (product: AdminProductSummary) => {
    setDetails((prev) => { const { [product.publicId]: _old, ...rest } = prev; return rest; });
    adminProductService.get(product.publicId, token)
      .then((res) => setDetails((prev) => ({ ...prev, [product.publicId]: res })))
      .catch(() => setDetails((prev) => ({ ...prev, [product.publicId]: 'error' })));
  };

  const variants = detail && detail !== 'error' ? detail.variants ?? [] : [];
  // A product with a single variant needs no choice.
  const chosen = variants.find((v) => v.publicId === variantId) ?? (variants.length === 1 ? variants[0] : undefined);
  const canAdd = Boolean(chosen && !added.has(chosen.publicId) && isValidQuantity(quantity) && !full && !disabled);

  const add = () => {
    if (!open || !chosen || !canAdd || !detail || detail === 'error') return;
    onAdd({
      variantId: chosen.publicId,
      quantity: String(Number(quantity)),
      productName: open.name,
      variantName: chosen.name,
      sku: chosen.sku,
      imageUrl: detail.images?.find((image) => image.variantId === chosen.publicId)?.url ?? imageOf(open),
    });
    setOpenId(null);
    setVariantId('');
    setQuantity('1');
  };

  return (
    <div className="combo-picker adm-sub-picker">
      <div className="combo-picker-search">
        <Search size={14} aria-hidden="true" />
        <input value={query} maxLength={100} onChange={(e) => { setQuery(e.target.value); setOpenId(null); }} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} placeholder="Search products by name or SKU" aria-label="Search products" disabled={disabled} />
        {loading && <Loader2 size={14} className="spin" aria-label="Searching" />}
      </div>
      {full && <p className="combo-picker-note">A plan can have up to {SUBSCRIPTION_LIMITS.itemsMax} products.</p>}
      <div className="combo-picker-list">
        {error ? (
          <div className="combo-picker-empty is-error" role="alert">{error} <button type="button" className="btn ghost small" onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>
        ) : products.length === 0 ? (
          <div className="combo-picker-empty">{loading ? 'Loading products…' : 'No products found.'}</div>
        ) : products.map((product) => {
          const isOpen = openId === product.publicId;
          const image = imageOf(product);
          return (
            <div key={product.publicId} className={`combo-picker-product${isOpen ? ' is-open' : ''}`}>
              <button type="button" className="combo-picker-product-row" onClick={() => choose(product)} aria-expanded={isOpen} disabled={disabled}>
                {image ? <img src={image} alt="" /> : <span className="combo-thumb-empty" aria-hidden="true" />}
                <span className="combo-picker-product-name">
                  <b>{product.name}</b>
                  <small>{[product.categoryName, `${product.variantCount} variant${product.variantCount === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small>
                </span>
                {product.status !== 'ACTIVE' && <span className="badge gray">{product.status === 'DRAFT' ? 'Draft' : 'Archived'}</span>}
                <ChevronRight size={14} className="adm-sub-chevron" aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="adm-sub-variants">
                  {detail === undefined ? (
                    <div className="combo-picker-empty"><Loader2 size={13} className="spin" /> Loading variants…</div>
                  ) : detail === 'error' ? (
                    <div className="combo-picker-empty is-error" role="alert">Variants could not be loaded. <button type="button" className="btn ghost small" onClick={() => retryDetail(product)}>Retry</button></div>
                  ) : variants.length === 0 ? (
                    <div className="combo-picker-empty">This product has no variants.</div>
                  ) : (
                    <>
                      <div role="radiogroup" aria-label={`Variant of ${product.name}`} className="adm-sub-variant-list">
                        {variants.map((variant) => {
                          const already = added.has(variant.publicId);
                          return (
                            <label key={variant.publicId} className={`adm-sub-variant${chosen?.publicId === variant.publicId && !already ? ' is-chosen' : ''}`}>
                              <input type="radio" name="adm-sub-variant" checked={chosen?.publicId === variant.publicId && !already} onChange={() => setVariantId(variant.publicId)} disabled={disabled || already} />
                              <span>{variant.name}<small>{[variant.sku, variant.price ? formatMoney(variant.price) : ''].filter(Boolean).join(' · ')}</small></span>
                              {already ? <span className="badge green">Added</span> : variant.active === false && <span className="badge gray">Inactive</span>}
                            </label>
                          );
                        })}
                      </div>
                      <div className="adm-sub-add">
                        <label>Quantity
                          <input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, '').slice(0, 2))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} disabled={disabled} aria-invalid={!isValidQuantity(quantity)} />
                        </label>
                        <button type="button" className="btn primary small" onClick={add} disabled={!canAdd}><Plus size={13} /> Add to plan</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!error && total > products.length && <div className="combo-picker-empty">Showing {products.length} of {total}. Search to narrow it down.</div>}
      </div>
    </div>
  );
}
