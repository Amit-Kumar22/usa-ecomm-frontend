'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { balanceAfterText, formatRewardDate, rewardKindText, rewardReasonText, transactionAmountText } from '../../lib/rewards';
import type { RewardKind, RewardTransactionPage } from '../../types/rewards.types';

export type HistoryFilter = RewardKind | '';

interface Props {
  /** Kinds the customer may see (switched-on features only). */
  kinds: RewardKind[];
  filter: HistoryFilter;
  onFilter: (next: HistoryFilter) => void;
  data: RewardTransactionPage | null;
  page: number;
  onPage: (next: number) => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
}

const FILTER_LABEL: Record<string, string> = { '': 'All transactions', POINTS: 'Points', STORE_CREDIT: 'Store credit' };

export default function RewardsHistory({ kinds, filter, onFilter, data, page, onPage, loading, error, onRetry }: Props) {
  const rows = data?.content ?? [];
  const totalPages = Math.max(0, data?.totalPages ?? 0);
  const totalElements = data?.totalElements ?? 0;
  const multiKind = kinds.length > 1;
  const filterName = FILTER_LABEL[filter] ?? FILTER_LABEL[''];

  return (
    <section className="rw-section rw-history" aria-labelledby="rw-history-title">
      <header className="rw-history-head">
        <div>
          <h2 id="rw-history-title"><History size={15} aria-hidden="true" /> Rewards history</h2>
          <p className="rw-muted">
            {multiKind ? filterName : FILTER_LABEL[kinds[0] ?? '']}
            {data && !loading ? <> · {totalElements.toLocaleString('en-US')} {totalElements === 1 ? 'entry' : 'entries'}</> : null}
          </p>
        </div>
        {multiKind && (
          <label className="rw-filter">
            <span>Show</span>
            <select value={filter} onChange={(e) => onFilter(e.target.value as HistoryFilter)} disabled={loading && !data}>
              <option value="">All transactions</option>
              {kinds.includes('POINTS') && <option value="POINTS">Points</option>}
              {kinds.includes('STORE_CREDIT') && <option value="STORE_CREDIT">Store credit</option>}
            </select>
          </label>
        )}
      </header>

      {error && (
        <div className="auth-error orders-error rw-history-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={onRetry} disabled={loading}>Try again</button>
        </div>
      )}

      {loading && !data ? (
        <div className="rw-history-skeleton" aria-label="Loading rewards history">
          {[0, 1, 2, 3].map((i) => <span key={i} />)}
        </div>
      ) : !error && rows.length === 0 ? (
        <div className="rw-history-empty">
          <p><b>No {filter === 'POINTS' ? 'points activity' : filter === 'STORE_CREDIT' ? 'store credit activity' : 'rewards activity'} yet.</b></p>
          <p className="rw-muted">Points you earn or use, and store credit you receive or spend, will appear here.</p>
        </div>
      ) : rows.length > 0 ? (
        <>
          <div className={`rw-table-wrap ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
            <table className="rw-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Reason</th>
                  <th scope="col" className="is-num">Amount</th>
                  <th scope="col" className="is-num">Balance after</th>
                  <th scope="col">Order</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const amount = transactionAmountText(t);
                  return (
                    <tr key={t.transactionId}>
                      <td data-label="Date">{formatRewardDate(t.createdAt, true) || '—'}</td>
                      <td data-label="Type"><span className={`rw-kind ${String(t.kind).toUpperCase() === 'STORE_CREDIT' ? 'is-credit' : 'is-points'}`}>{rewardKindText(t.kind)}</span></td>
                      <td data-label="Reason" className="rw-reason">{rewardReasonText(t.reason)}</td>
                      <td data-label="Amount" className={`is-num rw-amount is-${amount.sign}`}>{amount.text}</td>
                      <td data-label="Balance after" className="is-num">{balanceAfterText(t)}</td>
                      <td data-label="Order" className="rw-order">{t.orderNumber || '—'}</td>
                      <td data-label="Note" className="rw-note">{t.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <footer className="orders-pagination rw-pager">
              <span>Page {page + 1} of {totalPages}</span>
              <div className="orders-page-controls">
                <button className="orders-page-button" type="button" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={loading || page <= 0}>
                  <ChevronLeft size={18} />
                </button>
                <button className="orders-page-button" type="button" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={loading || page >= totalPages - 1}>
                  <ChevronRight size={18} />
                </button>
              </div>
            </footer>
          )}
        </>
      ) : null}
    </section>
  );
}
