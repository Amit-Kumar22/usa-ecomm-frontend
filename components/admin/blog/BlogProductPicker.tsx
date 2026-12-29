'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Search, X } from 'lucide-react';
import { formatMoney } from '../../../lib/catalog';
import { BLOG_LIMITS, type BlogProduct } from '../../../lib/admin-blog';
import { adminProductService } from '../../../services/admin/admin-product.service';
import type { AdminProductSummary } from '../../../types/product.types';
import styles from './blog.module.css';

function Thumb({ url }: { url?: string | null }) {
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" loading="lazy" />
    : <span className="combo-thumb-empty" aria-hidden="true" />;
}

/** Links products to a post, in display order, using the admin catalog search. */
export default function BlogProductPicker({ token, value, error, disabled, editing, onChange }: {
  token: string | null;
  value: BlogProduct[];
  error?: string;
  disabled: boolean;
  /** The post already exists. */
  editing: boolean;
  onChange: (products: BlogProduct[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const seqRef = useRef(0);

  useEffect(() => {
    if (!token) return;
    const seq = ++seqRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      try {
        // The API returns only products for sale with a post, so only those are offered.
        const res = await adminProductService.list({ q: query, status: 'ACTIVE', page: 0, size: 20, sort: 'name,ASC' }, token);
        if (seq === seqRef.current) setProducts(res?.content ?? []);
      } catch {
        if (seq !== seqRef.current) return;
        setProducts([]);
        setLoadError('Could not load products. Change the search to try again.');
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, token]);

  const selected = new Set(value.map((product) => product.publicId));
  const full = value.length >= BLOG_LIMITS.products;
  const move = (index: number, by: 1 | -1) => {
    const next = [...value];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  return (
    <div className="panel">
      <h3 className={styles.sectionTitle}>Linked products <small>{value.length}/{BLOG_LIMITS.products}</small></h3>
      {editing && (
        <p className={styles.notice}>
          Only products currently for sale are listed here. If a linked product has been taken off sale, saving this post removes the link.
        </p>
      )}
      {value.length > 0 ? (
        <ul className={styles.selected} aria-label="Selected products">
          {value.map((product, index) => (
            <li key={product.publicId}>
              <Thumb url={product.imageUrl} />
              <span><b>{product.name}</b><small>{[product.sku, product.price ? formatMoney(product.price) : ''].filter(Boolean).join(' · ')}</small></span>
              <button type="button" className="icon-btn" disabled={disabled || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${product.name} up`}><ArrowUp size={13} /></button>
              <button type="button" className="icon-btn" disabled={disabled || index === value.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${product.name} down`}><ArrowDown size={13} /></button>
              <button type="button" className="icon-btn danger" disabled={disabled} onClick={() => onChange(value.filter((item) => item.publicId !== product.publicId))} aria-label={`Remove ${product.name}`}><X size={13} /></button>
            </li>
          ))}
        </ul>
      ) : <p className={styles.hint}>No products linked yet.</p>}
      {error && <span className="field-error" role="alert">{error}</span>}

      <div className="combo-picker">
        <div className="combo-picker-search">
          <Search size={14} aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products by name…" aria-label="Search products" disabled={disabled} />
        </div>
        {full && <p className="combo-picker-note">A post can link up to {BLOG_LIMITS.products} products.</p>}
        <div className="combo-picker-list" role="list">
          {loading ? <div className="combo-picker-empty"><Loader2 size={14} className="spin" /> Loading products…</div>
            : loadError ? <div className="combo-picker-empty is-error">{loadError}</div>
              : products.length === 0 ? <div className="combo-picker-empty">No active products found.</div>
                : products.map((product) => {
                  const added = selected.has(product.publicId);
                  return (
                    <div key={product.publicId} className={`combo-picker-product ${styles.pickerRow}`} role="listitem">
                      <Thumb url={product.imageUrl} />
                      <span className="combo-picker-product-name">
                        <b>{product.name}</b>
                        <small>{[product.sku, product.categoryName, product.minPrice ? formatMoney(product.minPrice) : ''].filter(Boolean).join(' · ')}</small>
                      </span>
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={disabled || added || full}
                        aria-label={added ? `${product.name} added` : `Add ${product.name}`}
                        onClick={() => onChange([...value, { publicId: product.publicId, name: product.name, imageUrl: product.imageUrl, sku: product.sku, price: product.minPrice }])}
                      >
                        {added ? 'Added' : <><Plus size={12} /> Add</>}
                      </button>
                    </div>
                  );
                })}
        </div>
      </div>
    </div>
  );
}
