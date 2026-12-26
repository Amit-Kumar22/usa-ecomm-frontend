'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';

export interface SelectedProduct {
  id: string;
  name: string;
}

interface QuestionProductFilterProps {
  token: string | null;
  value: SelectedProduct | null;
  onChange: (product: SelectedProduct | null) => void;
}

/** Product picker for the productId filter: searches the admin product list and sends the exact public id. */
export default function QuestionProductFilter({ token, value, onChange }: QuestionProductFilterProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SelectedProduct[]>([]);
  const [error, setError] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    const t = setTimeout(() => {
      setLoading(true);
      setError('');
      adminProductService
        .list({ q: query, page: 0, size: 8, sort: 'name,ASC' }, token)
        .then((res) => {
          if (cancelled) return;
          const list = Array.isArray(res?.content) ? res.content : [];
          setResults(list.filter((p) => p.publicId).map((p) => ({ id: p.publicId, name: p.name })));
        })
        .catch(() => { if (!cancelled) setError('Could not load products.'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, query, token]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  if (value) {
    return (
      <div className="aq-product-chip" title={value.id}>
        <span>{value.name}</span>
        <button type="button" onClick={() => onChange(null)} aria-label="Clear product filter"><X size={13} /></button>
      </div>
    );
  }

  return (
    <div className="aq-product-filter" ref={wrapRef}>
      <Search size={14} />
      <input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
        placeholder="Filter by product…"
        aria-label="Filter by product"
        aria-expanded={open}
        role="combobox"
        aria-controls="aq-product-options"
        aria-autocomplete="list"
      />
      {open && (
        <div className="aq-product-options" id="aq-product-options" role="listbox">
          {loading ? (
            <div className="aq-product-option-state"><Loader2 size={13} className="spin" /> Searching…</div>
          ) : error ? (
            <div className="aq-product-option-state is-error">{error}</div>
          ) : results.length === 0 ? (
            <div className="aq-product-option-state">No products found.</div>
          ) : results.map((p) => (
            <button
              type="button"
              role="option"
              aria-selected={false}
              key={p.id}
              className="aq-product-option"
              onClick={() => { onChange(p); setOpen(false); setQuery(''); }}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
