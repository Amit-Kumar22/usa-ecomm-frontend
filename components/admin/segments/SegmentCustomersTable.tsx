'use client';

import React from 'react';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import { countText } from '../../../lib/admin-segments';
import type { SegmentCustomer } from '../../../types/admin-segment.types';

interface Props {
  rows: SegmentCustomer[];
  loading: boolean;
  /** Preview: name with email, orders, spend. */
  compact?: boolean;
  emptyText: string;
}

export default function SegmentCustomersTable({ rows, loading, compact = false, emptyText }: Props) {
  const cols = compact ? 3 : 7;
  return (
    <div className="table-wrap" aria-busy={loading}>
      <table className={`data-table combo-table ${compact ? 'adm-sg-sample' : 'adm-rw-table adm-sg-customers'}`}>
        <thead>
          <tr>
            <th>Customer</th>
            {!compact && <th>Email</th>}
            <th className="text-right">Orders</th>
            <th className="text-right">Spend</th>
            {!compact && <><th>Last order</th><th>Joined</th><th>Marketing email</th></>}
          </tr>
        </thead>
        <tbody>
          {loading && rows.length === 0 ? (
            Array.from({ length: 5 }, (_, i) => <tr key={`s${i}`} aria-hidden="true">{Array.from({ length: cols }, (__, j) => <td key={j}><span className="skeleton adm-sg-skel" /></td>)}</tr>)
          ) : rows.length === 0 ? (
            <tr><td colSpan={cols} className="muted combo-table-state">{emptyText}</td></tr>
          ) : rows.map((c) => (
            <tr key={c.userId} className={loading ? 'adm-ret-row-loading' : undefined}>
              <td data-label="Customer" className="adm-sg-name">{c.fullName || '—'}{compact && <small>{c.email || '—'}</small>}</td>
              {!compact && <td data-label="Email">{c.email || '—'}</td>}
              <td data-label="Orders" className="text-right">{countText(c.paidOrders)}</td>
              <td data-label="Spend" className="text-right combo-nowrap">{formatCharge(c.spent) || '—'}</td>
              {!compact && (
                <>
                  <td data-label="Last order" className="combo-table-small">{formatReturnDate(c.lastOrderAt) || 'Never'}</td>
                  <td data-label="Joined" className="combo-table-small">{formatReturnDate(c.joinedAt) || '—'}</td>
                  <td data-label="Marketing email"><span className={`badge ${c.marketingOptIn ? 'green' : 'gray'}`}>{c.marketingOptIn ? 'Agreed' : 'No'}</span></td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
