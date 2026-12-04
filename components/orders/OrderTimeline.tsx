'use client';

import React from 'react';
import {
  actorLabel,
  formatDateTime,
  orderStatusLabel,
} from '../../lib/admin-orders';
import type { OrderHistoryEntry } from '../../types/admin-orders.types';

interface OrderTimelineProps {
  entries?: OrderHistoryEntry[] | null;
}

function transitionLabel(entry: OrderHistoryEntry): string {
  if (entry.from && entry.to) return `${orderStatusLabel(entry.from)} → ${orderStatusLabel(entry.to)}`;
  if (entry.to) return orderStatusLabel(entry.to);
  if (entry.from) return `${orderStatusLabel(entry.from)} → ?`;
  return 'Status updated';
}

export default function OrderTimeline({ entries }: OrderTimelineProps) {
  const list = Array.isArray(entries) ? [...entries] : [];
  if (list.length === 0) {
    return <p className="orders-muted-note">No order history is available yet.</p>;
  }

  list.sort((left, right) => {
    const leftTime = left.at ? new Date(left.at).getTime() : 0;
    const rightTime = right.at ? new Date(right.at).getTime() : 0;
    return (Number.isNaN(leftTime) ? 0 : leftTime) - (Number.isNaN(rightTime) ? 0 : rightTime);
  });

  return (
    <ol className="orders-timeline">
      {list.map((entry, index) => (
        <li key={`${entry.at || 'entry'}-${entry.to || index}-${index}`}>
          <span className="orders-timeline-dot" />
          <div>
            <strong>
              {transitionLabel(entry)}
              {entry.override ? (
                <span className="badge saffron" style={{ marginLeft: 8 }}>Override</span>
              ) : null}
            </strong>
            {entry.note && <span>{entry.note}</span>}
            <time>{formatDateTime(entry.at)}</time>
            <span className="muted" style={{ fontSize: 11 }}>by {actorLabel(entry.actor)}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
