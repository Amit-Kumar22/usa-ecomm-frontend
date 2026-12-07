'use client';

import React from 'react';
import { stateLabel, stateSummary } from '../../../lib/shipping';

interface StateChipsProps {
  states: string[];
  limit?: number;
  emptyLabel?: string;
}

export default function StateChips({
  states,
  limit = 4,
  emptyLabel = 'No states assigned',
}: StateChipsProps) {
  if (!Array.isArray(states) || states.length === 0) {
    return <span className="muted shipping-state-empty">{emptyLabel}</span>;
  }

  const visible = limit > 0 ? states.slice(0, limit) : states;
  const hidden = limit > 0 ? states.slice(limit) : [];
  const title = stateSummary(states);

  return (
    <div className="shipping-state-chips" title={title}>
      {visible.map((code) => (
        <span key={code} className="badge gray" title={stateLabel(code)}>{code}</span>
      ))}
      {hidden.length > 0 && (
        <span className="badge blue shipping-state-more" title={title}>+{hidden.length}</span>
      )}
    </div>
  );
}
