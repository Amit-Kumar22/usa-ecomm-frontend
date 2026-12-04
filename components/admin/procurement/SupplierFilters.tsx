'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { SUPPLIER_SORT_OPTIONS } from '../../../lib/procurement';
import type {
  SupplierFilterValues,
  SupplierSortField,
  SortDirection,
} from '../../../types/procurement.types';

interface SupplierFiltersProps {
  values: SupplierFilterValues;
  onChange: (values: SupplierFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
  sortField: SupplierSortField;
  sortDirection: SortDirection;
  onSortFieldChange: (field: SupplierSortField) => void;
  onSortDirectionChange: (direction: SortDirection) => void;
}

export default function SupplierFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionChange,
}: SupplierFiltersProps) {
  const set = <K extends keyof SupplierFilterValues>(key: K, value: SupplierFilterValues[K]) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <form
      className="payment-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="filter-field">
        <label htmlFor="sup-q">Search</label>
        <input
          id="sup-q"
          value={values.q}
          onChange={(event) => set('q', event.target.value)}
          placeholder="Name, code or city"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="sup-active">Status</label>
        <select
          id="sup-active"
          value={values.active}
          onChange={(event) => set('active', event.target.value as SupplierFilterValues['active'])}
        >
          <option value="">All suppliers</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="sup-sort">Sort By</label>
        <select
          id="sup-sort"
          value={sortField}
          onChange={(event) => onSortFieldChange(event.target.value as SupplierSortField)}
        >
          {SUPPLIER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="sup-direction">Direction</label>
        <select
          id="sup-direction"
          value={sortDirection}
          onChange={(event) => onSortDirectionChange(event.target.value as SortDirection)}
        >
          <option value="ASC">Ascending</option>
          <option value="DESC">Descending</option>
        </select>
      </div>

      <div className="filter-actions">
        <button type="submit" className="btn primary small" disabled={loading}>
          <Filter size={14} /> Apply Filters
        </button>
        <button type="button" className="btn ghost small" onClick={onClear} disabled={loading}>
          <RotateCcw size={14} /> Clear All
        </button>
      </div>
    </form>
  );
}
