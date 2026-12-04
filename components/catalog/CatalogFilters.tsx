'use client';

import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { FlatCategory } from '../../lib/catalog';

export interface CatalogCollectionOption {
  slug: string;
  name: string;
}

export interface CatalogFilterValues {
  q: string;
  category: string;
  collection: string;
  minPrice: string;
  maxPrice: string;
  tags: string[];
  veg: string;
  inStock: boolean;
}

interface CatalogFiltersProps {
  mode: 'shop' | 'category' | 'collection';
  categories: FlatCategory[];
  collections: CatalogCollectionOption[];
  availableTags: string[];
  values: CatalogFilterValues;
  hasFilters: boolean;
  onSearch: (q: string) => void;
  onCategoryChange: (slug: string) => void;
  onCollectionChange: (slug: string) => void;
  onPriceApply: (min: string, max: string) => void;
  onVegChange: (value: string) => void;
  onInStockChange: (value: boolean) => void;
  onToggleTag: (tag: string) => void;
  onClearAll: () => void;
}

export default function CatalogFilters({
  mode,
  categories,
  collections,
  availableTags,
  values,
  hasFilters,
  onSearch,
  onCategoryChange,
  onCollectionChange,
  onPriceApply,
  onVegChange,
  onInStockChange,
  onToggleTag,
  onClearAll,
}: CatalogFiltersProps) {
  const [search, setSearch] = useState(values.q);
  const [minInput, setMinInput] = useState(values.minPrice);
  const [maxInput, setMaxInput] = useState(values.maxPrice);

  useEffect(() => {
    setSearch(values.q);
  }, [values.q]);

  useEffect(() => {
    setMinInput(values.minPrice);
  }, [values.minPrice]);

  useEffect(() => {
    setMaxInput(values.maxPrice);
  }, [values.maxPrice]);

  return (
    <div className="catalog-filter-body">
      <form
        className="catalog-filter-search"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch(search.trim());
        }}
      >
        <Search size={16} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products..."
          aria-label="Search products"
        />
        {search && (
          <button
            type="button"
            className="filter-clear-input"
            aria-label="Clear search"
            onClick={() => {
              setSearch('');
              onSearch('');
            }}
          >
            <X size={14} />
          </button>
        )}
      </form>

      {mode !== 'category' && (
        <div className="filter-group">
          <div className="sidebar-label">Category</div>
          <select value={values.category} onChange={(e) => onCategoryChange(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {`${'\u00A0'.repeat(c.depth * 2)}${c.name}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {mode !== 'collection' && collections.length > 0 && (
        <div className="filter-group">
          <div className="sidebar-label">Collection</div>
          <select value={values.collection} onChange={(e) => onCollectionChange(e.target.value)}>
            <option value="">All collections</option>
            {collections.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="filter-group">
        <div className="sidebar-label">Price (USD)</div>
        <div className="price-range">
          <input
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="Min"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
          />
          <span>to</span>
          <input
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="Max"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn ghost small filter-apply"
          onClick={() => onPriceApply(minInput.trim(), maxInput.trim())}
        >
          Apply price
        </button>
      </div>

      <div className="filter-group">
        <div className="sidebar-label">Dietary</div>
        <select value={values.veg} onChange={(e) => onVegChange(e.target.value)}>
          <option value="">All products</option>
          <option value="true">Vegetarian</option>
          <option value="false">Non-vegetarian</option>
        </select>
      </div>

      <label className="filter-checkbox">
        <input
          type="checkbox"
          checked={values.inStock}
          onChange={(e) => onInStockChange(e.target.checked)}
        />
        In stock only
      </label>

      {availableTags.length > 0 && (
        <div className="filter-group">
          <div className="sidebar-label">Tags</div>
          <div className="tag-list">
            {availableTags.map((tag) => {
              const active = values.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`tag-chip${active ? ' active' : ''}`}
                  onClick={() => onToggleTag(tag)}
                  aria-pressed={active}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasFilters && (
        <button type="button" className="btn ghost small clear-all-filters" onClick={onClearAll}>
          <SlidersHorizontal size={14} /> Clear all filters
        </button>
      )}
    </div>
  );
}
