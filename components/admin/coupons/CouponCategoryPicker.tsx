'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { adminCategoryService } from '../../../services/admin/admin-category.service';
import type { AdminCategory } from '../../../types/category.types';

interface CouponCategoryPickerProps {
  token: string | null;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export default function CouponCategoryPicker({ token, selectedIds, onChange }: CouponCategoryPickerProps) {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async (q: string) => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminCategoryService.list(token);
      const list: AdminCategory[] = Array.isArray(res) ? res : [];
      const filtered = q.trim()
        ? list.filter((c) => (c.name || '').toLowerCase().includes(q.trim().toLowerCase()))
        : list;
      setCategories(filtered);
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const t = setTimeout(() => load(query), 250);
    return () => clearTimeout(t);
  }, [query, load]);

  const filtered = categories;
  const selectedCategories = categories.filter((c) => selectedIds.includes(c.publicId));

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  const selectAll = () => {
    onChange(Array.from(new Set([...selectedIds, ...filtered.map((c) => c.publicId)])));
  };

  const clearAll = () => onChange([]);

  const removeSelected = (id: string) => {
    onChange(selectedIds.filter((x) => x !== id));
  };

  return (
    <div className="field" style={{ gridColumn: '1 / -1' }}>
      <span>Categories</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
          <input
            placeholder="Search categories..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ paddingLeft: 30, width: '100%' }}
            aria-label="Search categories for coupon"
          />
        </div>
        <button type="button" className="btn ghost small" onClick={selectAll} disabled={loading || filtered.length === 0}>Select All</button>
        <button type="button" className="btn ghost small" onClick={clearAll} disabled={loading}>Clear</button>
      </div>
      {selectedCategories.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {selectedCategories.map((c) => (
            <span key={c.publicId} className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {c.name}
              <button type="button" onClick={() => removeSelected(c.publicId)} aria-label={`Remove ${c.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', display: 'inline-flex' }}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div style={{ border: '1px solid var(--line)', borderRadius: 12, maxHeight: 180, overflowY: 'auto', background: '#fff' }}>
        {loading ? (
          <div className="muted" style={{ padding: 16, textAlign: 'center' }}>Loading categories...</div>
        ) : filtered.length === 0 ? (
          <div className="muted" style={{ padding: 16, textAlign: 'center' }}>No categories found.</div>
        ) : (
          filtered.map((c) => (
            <label key={c.publicId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderBottom: '1px solid var(--line)', cursor: 'pointer', background: selectedIds.includes(c.publicId) ? 'var(--cream)' : 'transparent' }}>
              <input type="checkbox" checked={selectedIds.includes(c.publicId)} onChange={() => toggle(c.publicId)} />
              <span style={{ fontSize: 13 }}>{c.name}</span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
