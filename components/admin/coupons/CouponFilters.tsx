'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

interface CouponFiltersProps {
  query: string;
  onQueryChange: (val: string) => void;
  status: 'all' | 'active' | 'inactive';
  onStatusChange: (val: 'all' | 'active' | 'inactive') => void;
  sort: string;
  onSortChange: (val: string) => void;
  onReset: () => void;
}

export default function CouponFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  onReset,
}: CouponFiltersProps) {
  const hasFilters = Boolean(query.trim() || status !== 'all' || sort !== 'createdAt,DESC');

  return (
    <div className="panel-actions" style={{ gap: 8, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
        <input
          placeholder="Search coupon code..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          style={{ paddingLeft: 30, minWidth: 180 }}
          aria-label="Search coupons"
        />
      </div>

      <select value={status} onChange={(e) => onStatusChange(e.target.value as 'all' | 'active' | 'inactive')} aria-label="Filter by status">
        <option value="all">All Coupons</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>

      <select value={sort} onChange={(e) => onSortChange(e.target.value)} aria-label="Sort coupons">
        <option value="createdAt,DESC">Created Date (Newest First)</option>
        <option value="createdAt,ASC">Created Date (Oldest First)</option>
        <option value="code,DESC">Coupon Code (Z - A)</option>
        <option value="code,ASC">Coupon Code (A - Z)</option>
        <option value="validFrom,DESC">Valid From (Newest First)</option>
        <option value="validTo,DESC">Valid To (Newest First)</option>
      </select>

      {hasFilters && (
        <button type="button" className="btn ghost small" onClick={onReset} title="Clear filters">
          <X size={14} /> Clear
        </button>
      )}
    </div>
  );
}
