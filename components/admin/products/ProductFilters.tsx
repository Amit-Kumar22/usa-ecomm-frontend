'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import type { AdminCategory } from '../../../types/category.types';
import type { ProductStatus } from '../../../types/product.types';

interface ProductFiltersProps {
  query: string;
  onQueryChange: (val: string) => void;
  status: ProductStatus | '';
  onStatusChange: (val: ProductStatus | '') => void;
  categoryId: string;
  onCategoryChange: (val: string) => void;
  sort: string;
  onSortChange: (val: string) => void;
  categories: AdminCategory[];
  onReset: () => void;
}

export default function ProductFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  categoryId,
  onCategoryChange,
  sort,
  onSortChange,
  categories,
  onReset,
}: ProductFiltersProps) {
  const hasFilters = Boolean(query.trim() || status || categoryId || sort !== 'updatedAt,DESC');

  return (
    <div className="panel-actions" style={{ gap: 8 }}>
      <div className="product-filter-search" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
        <input
          placeholder="Search name, slug or SKU..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          maxLength={100}
          style={{ paddingLeft: 30, minWidth: 0, width: '100%' }}
          aria-label="Search products"
        />
      </div>

      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as ProductStatus | '')}
        aria-label="Filter by status"
      >
        <option value="">All statuses</option>
        <option value="ACTIVE">Active</option>
        <option value="DRAFT">Draft</option>
        <option value="ARCHIVED">Archived</option>
      </select>

      <select
        value={categoryId}
        onChange={(e) => onCategoryChange(e.target.value)}
        aria-label="Filter by category"
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.publicId} value={c.publicId}>
            {c.name}
          </option>
        ))}
      </select>

      <select
        value={sort}
        onChange={(e) => onSortChange(e.target.value)}
        aria-label="Sort products"
      >
        <option value="updatedAt,DESC">Recently Updated</option>
        <option value="updatedAt,ASC">Oldest Updated</option>
        <option value="createdAt,DESC">Newest Created</option>
        <option value="createdAt,ASC">Oldest Created</option>
        <option value="name,ASC">Name (A–Z)</option>
        <option value="name,DESC">Name (Z–A)</option>
        <option value="status,ASC">Status (ascending)</option>
        <option value="status,DESC">Status (descending)</option>
        <option value="publishedAt,DESC">Newly Published</option>
        <option value="publishedAt,ASC">Oldest Published</option>
      </select>

      {hasFilters && (
        <button
          type="button"
          className="btn ghost small"
          onClick={onReset}
          title="Clear filters"
        >
          <X size={14} /> Clear
        </button>
      )}
    </div>
  );
}
