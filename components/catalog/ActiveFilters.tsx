'use client';

import React from 'react';
import { X } from 'lucide-react';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export default function ActiveFilters({
  chips,
  onClearAll,
}: {
  chips: ActiveFilterChip[];
  onClearAll: () => void;
}) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="active-filters" aria-label="Active filters">
      <span className="active-filters-label">Active:</span>
      {chips.map((chip) => (
        <button key={chip.key} type="button" className="active-chip" onClick={chip.onRemove}>
          {chip.label}
          <X size={12} />
        </button>
      ))}
      <button type="button" className="active-clear" onClick={onClearAll}>Clear all</button>
    </div>
  );
}
