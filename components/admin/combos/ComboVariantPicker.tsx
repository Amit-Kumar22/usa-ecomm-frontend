'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { formatMoney } from '../../../lib/catalog';
import type { AdminProductSummary } from '../../../types/product.types';
import type { AdminVariant } from '../../../types/variant.types';
import type { ComboFormItem } from '../../../lib/admin-combos';

interface ComboVariantPickerProps {
  token: string | null;
  selected: ComboFormItem[];
  maxItems: number;
  disabled?: boolean;
  onAdd: (item: ComboFormItem) => void;
}

interface VariantState {
  loading: boolean;
  error: string;
  variants: AdminVariant[];
}

/** Search products (existing admin catalog API), open one and add its variants to the combo. */
export default function ComboVariantPicker({ token, selected, maxItems, disabled = false, onAdd }: ComboVariantPickerProps) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [variantsByProduct, setVariantsByProduct] = useState<Record<string, VariantState>>({});
  const searchSeq = useRef(0);

  const search = useCallback(async (q: string) => {
    if (!token) return;
    const seq = ++searchSeq.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminProductService.list({ q, page: 0, size: 20, sort: 'name,ASC' }, token);
      if (seq === searchSeq.current) setProducts(res?.content ?? []);
    } catch (err: unknown) {
      if (seq !== searchSeq.current) return;
      setProducts([]);
      setError(err instanceof Error && err.message ? err.message : 'Could not load products.');
    } finally {
      if (seq === searchSeq.current) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const t = setTimeout(() => void search(query), 300);
    return () => clearTimeout(t);
  }, [query, search]);

  const loadVariants = async (product: AdminProductSummary) => {
    if (!token) return;
    setVariantsByProduct((prev) => ({ ...prev, [product.publicId]: { loading: true, error: '', variants: prev[product.publicId]?.variants ?? [] } }));
    try {
      const full = await adminProductService.get(product.publicId, token);
      setVariantsByProduct((prev) => ({ ...prev, [product.publicId]: { loading: false, error: '', variants: full?.variants ?? [] } }));
    } catch (err: unknown) {
      setVariantsByProduct((prev) => ({
        ...prev,
        [product.publicId]: { loading: false, error: err instanceof Error && err.message ? err.message : 'Could not load variants.', variants: [] },
      }));
    }
  };

  const toggleProduct = (product: AdminProductSummary) => {
    if (openId === product.publicId) {
      setOpenId(null);
      return;
    }
    setOpenId(product.publicId);
    if (!variantsByProduct[product.publicId]) void loadVariants(product);
  };

  const selectedIds = new Set(selected.map((item) => item.variantId));
  const full = selected.length >= maxItems;

  return (
    <div className="combo-picker">
      <div className="combo-picker-search">
        <Search size={14} aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products to add…"
          aria-label="Search products"
          disabled={disabled}
        />
      </div>
      {full && <p className="combo-picker-note">A combo can have up to {maxItems} different variants.</p>}
      <div className="combo-picker-list" role="list">
        {loading ? (
          <div className="combo-picker-empty"><Loader2 size={14} className="spin" /> Loading products…</div>
        ) : error ? (
          <div className="combo-picker-empty is-error">{error}</div>
        ) : products.length === 0 ? (
          <div className="combo-picker-empty">No products found.</div>
        ) : products.map((product) => {
          const open = openId === product.publicId;
          const state = variantsByProduct[product.publicId];
          return (
            <div key={product.publicId} className="combo-picker-product" role="listitem">
              <button type="button" className="combo-picker-product-row" onClick={() => toggleProduct(product)} aria-expanded={open} disabled={disabled}>
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="combo-thumb-empty" aria-hidden="true" />}
                <span className="combo-picker-product-name">
                  <b>{product.name}</b>
                  <small>{[product.sku, `${product.variantCount} variant${product.variantCount === 1 ? '' : 's'}`, product.status].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
              {open && (
                <div className="combo-picker-variants">
                  {!state || state.loading ? (
                    <div className="combo-picker-empty"><Loader2 size={13} className="spin" /> Loading variants…</div>
                  ) : state.error ? (
                    <div className="combo-picker-empty is-error">{state.error}</div>
                  ) : state.variants.length === 0 ? (
                    <div className="combo-picker-empty">This product has no variants.</div>
                  ) : state.variants.map((variant) => {
                    const added = selectedIds.has(variant.publicId);
                    return (
                      <div key={variant.publicId} className="combo-picker-variant">
                        <span className="combo-picker-variant-name">
                          <b>{variant.name}</b>
                          <small>
                            {[variant.sku, variant.price ? formatMoney(variant.price) : '', variant.active === false ? 'Inactive' : ''].filter(Boolean).join(' · ')}
                          </small>
                        </span>
                        <button
                          type="button"
                          className="btn ghost small"
                          disabled={disabled || added || full}
                          onClick={() => onAdd({
                            variantId: variant.publicId,
                            quantity: '1',
                            productName: product.name,
                            variantName: variant.name,
                            sku: variant.sku,
                            imageUrl: product.imageUrl ?? null,
                          })}
                        >
                          {added ? 'Added' : <><Plus size={12} /> Add</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
