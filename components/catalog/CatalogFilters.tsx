'use client';

import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { FlatCategory } from '../../lib/catalog';
import { useCurrency } from '../../context/CurrencyContext';
import {
  PUBLIC_PRODUCT_GENDERS,
  type PublicCatalogFilterOption,
  type PublicCatalogFilters,
  type PublicProductGender,
  type PublicProductType,
} from '../../services/public/public-product.service';

const PRICE_RANGES = [
  { label: 'Under $10', min: '', max: '10' },
  { label: '$10 – $25', min: '10', max: '25' },
  { label: '$25 – $50', min: '25', max: '50' },
  { label: '$50+', min: '50', max: '' },
];

const TYPE_OPTIONS: Array<{ value: PublicProductType | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'food', label: 'Food' },
  { value: 'apparel', label: 'Clothing' },
];

const DIET_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'true', label: 'Veg' },
  { value: 'false', label: 'Non-veg' },
];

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
  type: PublicProductType | '';
  sizes: string[];
  colours: string[];
  fabrics: string[];
  gender: PublicProductGender | '';
}

interface CatalogFiltersProps {
  mode: 'shop' | 'category' | 'collection';
  categories: FlatCategory[];
  collections: CatalogCollectionOption[];
  availableTags: string[];
  values: CatalogFilterValues;
  /** Sizes, colours, fabrics and gender. */
  showApparelFilters: boolean;
  /** Veg / non-veg. */
  showDietFilter: boolean;
  apparelFacets: PublicCatalogFilters;
  apparelFacetsLoading: boolean;
  apparelFacetsError: string;
  /** False in the drawer: typed values are reported as they change and applied together. */
  instant: boolean;
  /** Enter in the search box while not instant. */
  onSubmit: () => void;
  onSearch: (q: string) => void;
  onCategoryChange: (slug: string) => void;
  onCollectionChange: (slug: string) => void;
  onTypeChange: (type: PublicProductType | '') => void;
  onPriceApply: (min: string, max: string) => void;
  onVegChange: (value: string) => void;
  onInStockChange: (value: boolean) => void;
  onToggleTag: (tag: string) => void;
  onToggleSize: (size: string) => void;
  onToggleColour: (colour: string) => void;
  onToggleFabric: (fabric: string) => void;
  onGenderChange: (gender: PublicProductGender | '') => void;
  onRetryApparelFacets: () => void;
}

function ApparelFacetGroup({
  title,
  options,
  selected,
  loading,
  error,
  swatches = false,
  onToggle,
}: {
  title: string;
  options: PublicCatalogFilterOption[];
  selected: string[];
  loading: boolean;
  error: string;
  swatches?: boolean;
  onToggle: (value: string) => void;
}) {
  // The facet counts follow the current filters, so a value the customer has
  // already ticked can drop out of the list. Keep it visible so it can be unticked.
  const known = new Set(options.map((option) => option.value));
  const shown: Array<PublicCatalogFilterOption & { stale?: boolean }> = [
    ...options,
    ...selected.filter((value) => !known.has(value)).map((value) => ({ value, count: 0, stale: true })),
  ];
  return (
    <div className="filter-block apparel-facet-group">
      <div className="filter-block-head"><span>{title}</span></div>
      {shown.length > 0 ? (
        <div className="apparel-facet-list">
          {shown.map((option) => (
            <label className="apparel-facet-option" key={option.value}>
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => onToggle(option.value)}
              />
              {swatches && option.hex && (
                <span
                  className="apparel-facet-swatch"
                  style={{ backgroundColor: option.hex }}
                  aria-hidden="true"
                />
              )}
              <span className="apparel-facet-value">{option.value}</span>
              {!option.stale && <span className="apparel-facet-count">{option.count}</span>}
            </label>
          ))}
        </div>
      ) : (
        <p className="apparel-facet-empty">
          {loading ? `Loading ${title.toLowerCase()}…` : error ? 'Options unavailable.' : `No ${title.toLowerCase()} available.`}
        </p>
      )}
    </div>
  );
}

export default function CatalogFilters({
  mode,
  categories,
  collections,
  availableTags,
  values,
  showApparelFilters,
  showDietFilter,
  apparelFacets,
  apparelFacetsLoading,
  apparelFacetsError,
  instant,
  onSubmit,
  onSearch,
  onCategoryChange,
  onCollectionChange,
  onTypeChange,
  onPriceApply,
  onVegChange,
  onInStockChange,
  onToggleTag,
  onToggleSize,
  onToggleColour,
  onToggleFabric,
  onGenderChange,
  onRetryApparelFacets,
}: CatalogFiltersProps) {
  // Price filters are sent to the API in USD, whatever the display currency.
  const { isConverted } = useCurrency();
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
          if (instant) onSearch(search.trim());
          else onSubmit();
        }}
      >
        <Search size={15} />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!instant) onSearch(e.target.value.trim());
          }}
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

      {mode !== 'collection' && (
        <div className="filter-block filter-category-block">
          <div className="filter-block-head">
            <span>Category</span>
            {values.category && (
              <button type="button" className="filter-reset" onClick={() => onCategoryChange('')}>
                Reset
              </button>
            )}
          </div>
          <div className="filter-chip-list filter-chip-scroll">
            <button
              type="button"
              className={`filter-chip${!values.category ? ' active' : ''}`}
              aria-pressed={!values.category}
              onClick={() => onCategoryChange('')}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                className={`filter-chip${values.category === c.slug ? ' active' : ''}`}
                aria-pressed={values.category === c.slug}
                onClick={() => onCategoryChange(c.slug)}
              >
                {c.depth > 0 ? '– ' : ''}{c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode !== 'collection' && collections.length > 0 && (
        <div className="filter-block">
          <div className="filter-block-head">
            <span>Collection</span>
            {values.collection && (
              <button type="button" className="filter-reset" onClick={() => onCollectionChange('')}>
                Reset
              </button>
            )}
          </div>
          <div className="filter-chip-list filter-chip-scroll">
            <button
              type="button"
              className={`filter-chip${!values.collection ? ' active' : ''}`}
              onClick={() => onCollectionChange('')}
            >
              All
            </button>
            {collections.map((c) => (
              <button
                key={c.slug}
                type="button"
                className={`filter-chip${values.collection === c.slug ? ' active' : ''}`}
                onClick={() => onCollectionChange(c.slug)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="filter-block">
        <div className="filter-block-head">
          <span>Product type</span>
        </div>
        <div className="filter-segment" role="group" aria-label="Product type">
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              className={values.type === option.value ? 'active' : ''}
              aria-pressed={values.type === option.value}
              onClick={() => onTypeChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-block filter-price-block">
        <div className="filter-block-head">
          <span>{isConverted ? 'Price (USD)' : 'Price'}</span>
          {(values.minPrice || values.maxPrice) && (
            <button type="button" className="filter-reset" onClick={() => onPriceApply('', '')}>
              Reset
            </button>
          )}
        </div>
        <div className="filter-chip-list">
          {PRICE_RANGES.map((range) => {
            const active = values.minPrice === range.min && values.maxPrice === range.max;
            return (
              <button
                key={range.label}
                type="button"
                className={`filter-chip${active ? ' active' : ''}`}
                onClick={() => onPriceApply(range.min, range.max)}
              >
                {range.label}
              </button>
            );
          })}
        </div>
        <div className="filter-price-custom">
          <div className="price-range">
            <input
              type="number"
              min="0"
              inputMode="decimal"
              placeholder="Min"
              value={minInput}
              onChange={(e) => {
                setMinInput(e.target.value);
                if (!instant) onPriceApply(e.target.value.trim(), maxInput.trim());
              }}
              aria-label="Minimum price"
            />
            <span>to</span>
            <input
              type="number"
              min="0"
              inputMode="decimal"
              placeholder="Max"
              value={maxInput}
              onChange={(e) => {
                setMaxInput(e.target.value);
                if (!instant) onPriceApply(minInput.trim(), e.target.value.trim());
              }}
              aria-label="Maximum price"
            />
          </div>
          {instant && (
            <button
              type="button"
              className="filter-apply-btn"
              onClick={() => onPriceApply(minInput.trim(), maxInput.trim())}
            >
              Apply
            </button>
          )}
        </div>
      </div>

      {showApparelFilters && (
        <>
          <div className="filter-block apparel-gender-group">
            <div className="filter-block-head"><span>Gender</span></div>
            <div className="filter-chip-list" role="group" aria-label="Gender">
              <button
                type="button"
                className={`filter-chip${!values.gender ? ' active' : ''}`}
                aria-pressed={!values.gender}
                onClick={() => onGenderChange('')}
              >
                All
              </button>
              {PUBLIC_PRODUCT_GENDERS.map((gender) => (
                <button
                  key={gender}
                  type="button"
                  className={`filter-chip${values.gender === gender ? ' active' : ''}`}
                  aria-pressed={values.gender === gender}
                  onClick={() => onGenderChange(gender)}
                >
                  {gender.charAt(0) + gender.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {apparelFacetsError && (
            <div className="apparel-facet-error" role="alert">
              <span>{apparelFacetsError}</span>
              <button type="button" onClick={onRetryApparelFacets}>Retry</button>
            </div>
          )}
          {apparelFacetsLoading && (
            <p className="apparel-facet-status" role="status">Updating apparel filters…</p>
          )}
          <ApparelFacetGroup
            title="Sizes"
            options={apparelFacets.sizes}
            selected={values.sizes}
            loading={apparelFacetsLoading}
            error={apparelFacetsError}
            onToggle={onToggleSize}
          />
          <ApparelFacetGroup
            title="Colours"
            options={apparelFacets.colours}
            selected={values.colours}
            loading={apparelFacetsLoading}
            error={apparelFacetsError}
            swatches
            onToggle={onToggleColour}
          />
          <ApparelFacetGroup
            title="Fabric"
            options={apparelFacets.fabrics}
            selected={values.fabrics}
            loading={apparelFacetsLoading}
            error={apparelFacetsError}
            onToggle={onToggleFabric}
          />
        </>
      )}
      {showDietFilter && (
        <div className="filter-block">
          <div className="filter-block-head">
            <span>Dietary preference</span>
          </div>
          <div className="filter-segment" role="group" aria-label="Dietary preference">
            {DIET_OPTIONS.map((option) => (
              <button
                key={option.label}
                type="button"
                className={values.veg === option.value ? 'active' : ''}
                onClick={() => onVegChange(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="filter-switch-row">
        <span className="filter-switch-copy">
          <b>In stock only</b>
          <small>Hide sold-out products</small>
        </span>
        <span className="filter-switch">
          <input
            type="checkbox"
            checked={values.inStock}
            onChange={(e) => onInStockChange(e.target.checked)}
          />
          <span className="filter-switch-slider" aria-hidden />
        </span>
      </label>

      {availableTags.length > 0 && (
        <div className="filter-block">
          <div className="filter-block-head">
            <span>Tags</span>
          </div>
          <div className="filter-chip-list filter-chip-scroll">
            {availableTags.map((tag) => {
              const active = values.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`filter-chip${active ? ' active' : ''}`}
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

    </div>
  );
}
