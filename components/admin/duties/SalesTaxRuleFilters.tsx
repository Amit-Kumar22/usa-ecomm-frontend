'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import type { SalesTaxRuleStatusFilter } from '../../../types/duties.types';

interface SalesTaxRuleFiltersProps {
  query: string;
  onQueryChange: (value: string) => void;
  status: SalesTaxRuleStatusFilter;
  onStatusChange: (value: SalesTaxRuleStatusFilter) => void;
  sort: string;
  onSortChange: (value: string) => void;
  onReset: () => void;
}

export default function SalesTaxRuleFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  onReset,
}: SalesTaxRuleFiltersProps) {
  const hasFilters = Boolean(query.trim() || status !== 'all' || sort !== 'stateCode,ASC');

  return (
    <div className="panel-actions duties-filters">
      <div className="duties-search">
        <Search size={14} />
        <input
          placeholder="Search state code..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label="Search sales tax rules by state code"
        />
      </div>

      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as SalesTaxRuleStatusFilter)}
        aria-label="Filter by status"
      >
        <option value="all">All Statuses</option>
        <option value="enabled">Enabled</option>
        <option value="disabled">Disabled</option>
      </select>

      <select
        value={sort}
        onChange={(e) => onSortChange(e.target.value)}
        aria-label="Sort sales tax rules"
      >
        <option value="stateCode,ASC">State (A - Z)</option>
        <option value="stateCode,DESC">State (Z - A)</option>
        <option value="ratePercent,DESC">Tax Rate (Highest First)</option>
        <option value="ratePercent,ASC">Tax Rate (Lowest First)</option>
        <option value="updatedAt,DESC">Updated (Newest First)</option>
        <option value="updatedAt,ASC">Updated (Oldest First)</option>
      </select>

      {hasFilters && (
        <button type="button" className="btn ghost small" onClick={onReset} title="Clear filters">
          <X size={14} /> Clear
        </button>
      )}
    </div>
  );
}
