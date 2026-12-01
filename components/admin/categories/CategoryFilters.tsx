'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

interface CategoryFiltersProps {
  query: string;
  onQueryChange: (val: string) => void;
  status: 'all' | 'active' | 'inactive';
  onStatusChange: (val: 'all' | 'active' | 'inactive') => void;
  onReset: () => void;
}

export default function CategoryFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  onReset,
}: CategoryFiltersProps) {
  const hasFilters = Boolean(query.trim() || status !== 'all');

  return (
    <div className="panel-actions" style={{ gap: 8 }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
        <input
          placeholder="Search categories by name..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          style={{ paddingLeft: 30, minWidth: 210 }}
          aria-label="Search categories"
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
