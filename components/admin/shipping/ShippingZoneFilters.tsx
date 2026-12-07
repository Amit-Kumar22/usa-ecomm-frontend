'use client';

import React from 'react';
import { RotateCcw, Search } from 'lucide-react';

export type ShippingStatusFilter = 'all' | 'active' | 'inactive';

interface ShippingZoneFiltersProps {
  query: string;
  onQueryChange: (value: string) => void;
  status: ShippingStatusFilter;
  onStatusChange: (value: ShippingStatusFilter) => void;
  onReset: () => void;
  loading?: boolean;
}

export default function ShippingZoneFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  onReset,
  loading,
}: ShippingZoneFiltersProps) {
  return (
    <form className="payment-filters shipping-filters" onSubmit={(event) => event.preventDefault()}>
      <div className="filter-field shipping-search-field">
        <label htmlFor="shipping-zone-search">Search</label>
        <div className="users-search">
          <Search size={14} aria-hidden="true" />
          <input
            id="shipping-zone-search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Zone name or code"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="filter-field">
        <label htmlFor="shipping-zone-status">Status</label>
        <select
          id="shipping-zone-status"
          value={status}
          onChange={(event) => onStatusChange(event.target.value as ShippingStatusFilter)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="filter-actions">
        <button type="button" className="btn ghost small" onClick={onReset} disabled={loading}>
          <RotateCcw size={14} /> Clear Filters
        </button>
      </div>
    </form>
  );
}
