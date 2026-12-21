'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { adminCollectionService } from '../../../services/admin/admin-collection.service';
import type { AdminProductSummary } from '../../../types/product.types';
import type { AdminCollection } from '../../../types/collection.types';

interface CollectionProductManagerProps {
  open: boolean;
  collection: AdminCollection | null;
  token: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function CollectionProductManager({
  open,
  collection,
  token,
  onClose,
  onSaved,
}: CollectionProductManagerProps) {
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [size] = useState(20);

  useEffect(() => {
    if (!open || !collection) {
      setProducts([]);
      setSelectedIds([]);
      return;
    }

    setSelectedIds(collection.productIds ?? []);
    setQuery('');
    setPage(0);
  }, [open, collection]);

  useEffect(() => {
    if (!open || !collection) return;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const list = await adminCollectionService.listProducts(token);
        setProducts(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load products');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [open, collection, token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((product) => {
      if (!q) return true;
      return [product.name, product.slug, product.sku, product.categoryName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / size));
    const safePage = Math.min(page, totalPages - 1);
    const paged = list.slice(safePage * size, safePage * size + size);
    return { list, paged, total, totalPages, safePage };
  }, [products, query, page, size]);

  const selectAllFiltered = () => {
    setSelectedIds((previous) => Array.from(new Set([...previous, ...filtered.list.map((product) => product.publicId)])));
  };

  const deselectAllFiltered = () => {
    const filteredIds = new Set(filtered.list.map((product) => product.publicId));
    setSelectedIds((previous) => previous.filter((id) => !filteredIds.has(id)));
  };

  const toggleProduct = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const handleSave = async () => {
    if (!collection || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await adminCollectionService.updateProducts(
        collection.publicId,
        { productIds: selectedIds },
        token,
      );
      setSuccess('Products updated successfully.');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update collection products');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (!open || !collection) return null;

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="modal" style={{ maxWidth: 980 }} onClick={(event) => event.stopPropagation()}>
      <div className="panel-head">
        <div>
          <h3 style={{ marginBottom: 4 }}>Manage Products</h3>
          <div className="muted" style={{ fontSize: 12 }}>{collection.name} · {selectedIds.length} selected</div>
        </div>
        <div className="panel-actions">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
            <input
              placeholder="Search products..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              style={{ paddingLeft: 30, minWidth: 220 }}
              aria-label="Search products"
            />
          </div>
          <button type="button" className="btn ghost small" onClick={selectAllFiltered} disabled={loading || !filtered.list.length}>Select All</button>
          <button type="button" className="btn ghost small" onClick={deselectAllFiltered} disabled={loading || !selectedIds.length}>Deselect All</button>
          <button type="button" className="btn primary small" onClick={handleSave} disabled={saving || loading}>
            {saving ? 'Saving...' : 'Save Products'}
          </button>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      {success && <div className="auth-success" style={{ marginBottom: 12 }}>{success}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <span aria-hidden="true" />
              </th>
              <th>Product</th>
              <th>Category</th>
              <th>Status</th>
              <th>Price</th>
              <th>Variants</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>
                  Loading products...
                </td>
              </tr>
            ) : filtered.paged.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                  No products found.
                </td>
              </tr>
            ) : (
              filtered.paged.map((product) => (
                <tr key={product.publicId}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(product.publicId)}
                      onChange={() => toggleProduct(product.publicId)}
                      aria-label={`Select ${product.name}`}
                    />
                  </td>
                  <td>
                    {product.imageUrl ? <img src={product.imageUrl} alt="" className="thumb" /> : null}
                    <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{product.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'monospace' }}>{product.sku || product.slug}</div>
                  </td>
                  <td>{product.categoryName || '—'}</td>
                  <td>
                    <span className={`badge ${product.status === 'ACTIVE' ? 'green' : 'muted'}`}>{product.status}</span>
                  </td>
                  <td>{product.minPrice?.amount ?? '—'}</td>
                  <td>{product.variantCount}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 16,
          flexWrap: 'wrap',
          gap: 12,
          fontSize: 13,
          color: 'var(--muted)',
        }}
      >
        <div>
          Showing page <b>{filtered.safePage + 1}</b> of <b>{filtered.totalPages}</b> ({filtered.total} total)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn ghost small"
            disabled={filtered.safePage <= 0 || loading}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ChevronUp size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={filtered.safePage + 1 >= filtered.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronDown size={14} />
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
