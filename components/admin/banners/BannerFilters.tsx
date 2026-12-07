'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

interface BannerFiltersProps {
  query: string;
  onQueryChange: (val: string) => void;
  status: 'all' | 'active' | 'inactive';
  onStatusChange: (val: 'all' | 'active' | 'inactive') => void;
  liveStatus: 'all' | 'live' | 'scheduled' | 'expired';
  onLiveStatusChange: (val: 'all' | 'live' | 'scheduled' | 'expired') => void;
  placement: string;
  onPlacementChange: (val: string) => void;
  placements: string[];
  sort: string;
  onSortChange: (val: string) => void;
  onReset: () => void;
  totalCount: number;
  filteredCount: number;
}

export default function BannerFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  liveStatus,
  onLiveStatusChange,
  placement,
  onPlacementChange,
  placements,
  sort,
  onSortChange,
  onReset,
  totalCount,
  filteredCount,
}: BannerFiltersProps) {
  const hasFilters = Boolean(query.trim() || status !== 'all' || liveStatus !== 'all' || placement !== 'all' || sort !== 'sortOrder');

  return (
    <div>
      <div className="panel-actions" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
          <input
            placeholder="Search banners by title..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            style={{ paddingLeft: 30, minWidth: 180 }}
            aria-label="Search banners"
          />
        </div>

        <select value={status} onChange={(e) => onStatusChange(e.target.value as 'all' | 'active' | 'inactive')} aria-label="Filter by active status">
          <option value="all">All active states</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <select value={liveStatus} onChange={(e) => onLiveStatusChange(e.target.value as 'all' | 'live' | 'scheduled' | 'expired')} aria-label="Filter by live status">
          <option value="all">All live states</option>
          <option value="live">Live</option>
          <option value="scheduled">Scheduled</option>
          <option value="expired">Expired</option>
        </select>

        <select value={placement} onChange={(e) => onPlacementChange(e.target.value)} aria-label="Filter by placement">
          <option value="all">All placements</option>
          {placements.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>

        <select value={sort} onChange={(e) => onSortChange(e.target.value)} aria-label="Sort banners">
          <option value="sortOrder">Sort Order</option>
          <option value="createdAt">Newest First</option>
          <option value="title">Title A-Z</option>
        </select>

        {hasFilters && (
          <button type="button" className="btn ghost small" onClick={onReset} title="Clear filters">
            <X size={14} /> Clear
          </button>
        )}
      </div>

      <div className="muted" style={{ marginTop: 7, fontSize: 12 }}>
        Total banners: <strong style={{ color: 'var(--ink)' }}>{hasFilters ? filteredCount : totalCount}</strong>
        {hasFilters && ` of ${totalCount}`}
      </div>
    </div>
  );
}
