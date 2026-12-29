'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { latestBoxInfo } from '../../../lib/admin-subscriptions';
import { formatDay, subscriptionStatusInfo } from '../../../lib/subscriptions';
import type { AdminSubscription, AdminSubscriptionPage } from '../../../types/admin-subscription.types';
import type { CustomerInfo } from './useCustomers';

interface Props {
  list: AdminSubscriptionPage | null;
  loading: boolean;
  filtered: boolean;
  page: number;
  size: number;
  customer: (id?: string | null) => CustomerInfo | null | undefined;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (row: AdminSubscription) => void;
}

const COLS = 8;

export default function SubscribersTable({ list, loading, filtered, page, size, customer, onPageChange, onSizeChange, onView }: Props) {
  const rows = list?.content ?? [];
  const totalPages = list?.totalPages ?? 0;
  return (
    <>
      <div className="table-wrap" aria-busy={loading}>
        <table className="data-table combo-table adm-rw-table adm-gc-table adm-sub-table">
          <thead><tr><th>Customer Name</th><th>Customer Email</th><th>Plan</th><th>Status</th><th>Start Date</th><th>Next Box Date</th><th>Latest Box</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 5 }, (_, i) => <tr key={i} aria-hidden="true">{Array.from({ length: COLS }, (__, j) => <td key={j}><span className="skeleton adm-ret-skel" /></td>)}</tr>)
            ) : rows.length === 0 ? (
              <tr><td colSpan={COLS} className="muted combo-table-state"><Users size={22} aria-hidden="true" /><div>{filtered ? 'No subscribers with this status.' : 'No subscribers yet.'}</div></td></tr>
            ) : rows.map((row) => {
              const who = customer(row.customerId);
              const status = subscriptionStatusInfo(row.status);
              const box = latestBoxInfo(row.recentBoxes);
              const cancelled = String(row.status).toUpperCase() === 'CANCELLED';
              const pending = who === undefined ? <span className="skeleton adm-ret-skel" /> : null;
              return (
                <tr key={row.subscriptionId} className={loading ? 'adm-ret-row-loading' : undefined}>
                  <td data-label="Customer Name" className="adm-gc-name">{pending ?? (who?.name || (who ? '—' : <span className="adm-sub-id" title={row.customerId ?? undefined}>{row.customerId ? `ID ${row.customerId.slice(0, 8)}…` : '—'}</span>))}</td>
                  <td data-label="Customer Email">{pending ?? (who?.email || '—')}</td>
                  <td data-label="Plan">{row.planName || '—'}</td>
                  <td data-label="Status"><span className={`badge ${status.tone}`}>{status.label}</span></td>
                  <td data-label="Start Date" className="combo-nowrap">{formatDay(row.createdAt) || '—'}</td>
                  <td data-label="Next Box Date" className="combo-nowrap">{(!cancelled && formatDay(row.nextBoxOn)) || '—'}</td>
                  <td data-label="Latest Box">{box ? <span className={`badge ${box.tone}`}>{box.label}</span> : <span className="muted">No box yet</span>}</td>
                  <td data-label="Actions"><AdminRowActions view={{ onClick: () => onView(row), ariaLabel: `View subscription of ${who?.name || who?.email || 'customer'}` }} items={[]} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="combo-pager adm-sub-pager">
        <div><PageSummary loading={loading} total={list?.totalElements ?? 0}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({list?.totalElements ?? 0} total)</PageSummary></div>
        <div className="combo-pager-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page">{[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}</select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} /> Prev</button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next <ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  );
}
