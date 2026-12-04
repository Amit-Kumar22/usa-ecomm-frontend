'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import type { AdminProductSummary } from '../../../types/product.types';

interface CouponProductPickerProps {
  token: string | null;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export default function CouponProductPicker({ token, selectedIds, onChange }: CouponProductPickerProps) {
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(
    async (q: string) => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await adminProductService.list({ q, page: 0, size: 100, sort: 'name,ASC' }, token);
        setProducts(res?.content ?? []);
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    const t = setTimeout(() => load(query), 250);
    return () => clearTimeout(t);
  }, [query, load]);

  const filtered = products;
  const selectedProducts = products.filter((p) => selectedIds.includes(p.publicId));

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  const selectAll = () => {
    onChange(Array.from(new Set([...selectedIds, ...filtered.map((p) => p.publicId)])));
  };

  const clearAll = () => onChange([]);

  const removeSelected = (id: string) => {
    onChange(selectedIds.filter((x) => x !== id));
  };

  return (
    <div className="field" style={{ gridColumn: '1 / -1' }}>
      <span>Products</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
          <input
            placeholder="Search products..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ paddingLeft: 30, width: '100%' }}
            aria-label="Search products for coupon"
          />
        </div>
        <button type="button" className="btn ghost small" onClick={selectAll} disabled={loading || filtered.length === 0}>Select All</button>
        <button type="button" className="btn ghost small" onClick={clearAll} disabled={loading}>Clear</button>
      </div>
      {selectedProducts.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {selectedProducts.map((p) => (
            <span key={p.publicId} className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {p.name}
              <button type="button" onClick={() => removeSelected(p.publicId)} aria-label={`Remove ${p.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', display: 'inline-flex' }}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div
        style={{
          border: '1px solid var(--line)',
          borderRadius: 12,
          maxHeight: 180,
          overflowY: 'auto',
          background: '#fff',
        }}
      >
        {loading ? (
          <div className="muted" style={{ padding: 16, textAlign: 'center' }}>Loading products...</div>
        ) : filtered.length === 0 ? (
          <div className="muted" style={{ padding: 16, textAlign: 'center' }}>No products found.</div>
        ) : (
          filtered.map((p) => (
            <label key={p.publicId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderBottom: '1px solid var(--line)', cursor: 'pointer', background: selectedIds.includes(p.publicId) ? 'var(--cream)' : 'transparent' }}>
              <input type="checkbox" checked={selectedIds.includes(p.publicId)} onChange={() => toggle(p.publicId)} />
              <span style={{ fontSize: 13 }}>{p.name}</span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
