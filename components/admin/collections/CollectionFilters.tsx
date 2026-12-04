'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

interface CollectionFiltersProps {
  query: string;
  onQueryChange: (val: string) => void;
  status: 'all' | 'active' | 'inactive';
  onStatusChange: (val: 'all' | 'active' | 'inactive') => void;
  showOnHome: 'all' | 'yes' | 'no';
  onShowOnHomeChange: (val: 'all' | 'yes' | 'no') => void;
  sortBy: 'sortOrder' | 'name' | 'createdAt';
  onSortByChange: (val: 'sortOrder' | 'name' | 'createdAt') => void;
  sortDirection: 'asc' | 'desc';
  onSortDirectionChange: (val: 'asc' | 'desc') => void;
  onReset: () => void;
}

export default function CollectionFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  showOnHome,
  onShowOnHomeChange,
  sortBy,
  onSortByChange,
  sortDirection,
  onSortDirectionChange,
  onReset,
}: CollectionFiltersProps) {
  const hasFilters = Boolean(query.trim() || status !== 'all' || showOnHome !== 'all');

  return (
    <div className="panel-actions" style={{ gap: 8 }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
        <input
          placeholder="Search collections by name..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          style={{ paddingLeft: 30, minWidth: 210 }}
          aria-label="Search collections"
        />
      </div>

      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as 'all' | 'active' | 'inactive')}
        aria-label="Filter by status"
      >
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>

      <select value={sortBy} onChange={(e) => onSortByChange(e.target.value as 'sortOrder' | 'name' | 'createdAt')} aria-label="Sort collections">
        <option value="sortOrder">Sort order</option>
        <option value="name">Name</option>
        <option value="createdAt">Created date</option>
      </select>
      <select value={sortDirection} onChange={(e) => onSortDirectionChange(e.target.value as 'asc' | 'desc')} aria-label="Sort direction">
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>

      <select
        value={showOnHome}
        onChange={(e) => onShowOnHomeChange(e.target.value as 'all' | 'yes' | 'no')}
        aria-label="Filter by home visibility"
      >
        <option value="all">All home visibility</option>
        <option value="yes">Show on home</option>
        <option value="no">Not on home</option>
      </select>

      {hasFilters && (
        <button type="button" className="btn ghost small" onClick={onReset} title="Clear filters">
          <X size={14} /> Clear
        </button>
      )}
    </div>
  );
}
