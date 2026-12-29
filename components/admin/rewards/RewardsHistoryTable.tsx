'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { balanceAfterText, kindLabel, reasonText, transactionAmountText } from '../../../lib/admin-rewards';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import type { RewardTransaction } from '../../../types/admin-rewards.types';

interface Props {
  rows: RewardTransaction[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  onSizeChange: (s: number) => void;
}

const COLS = 9;

export default function RewardsHistoryTable({ rows, loading, page, size, totalElements, totalPages, onPageChange, onSizeChange }: Props) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table combo-table adm-rw-table">
          <thead>
            <tr>
              <th>Date</th><th>Type</th><th className="text-right">Amount</th><th className="text-right">Balance after</th>
              <th className="text-right">Credit value</th><th>Reason</th><th>Order</th><th>Note</th><th>Transaction</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 5 }, (_, i) => <tr key={`s${i}`} aria-hidden="true">{Array.from({ length: COLS }, (__, j) => <td key={j}><span className="skeleton adm-ret-skel" /></td>)}</tr>)
            ) : rows.length === 0 ? (
              <tr><td colSpan={COLS} className="muted combo-table-state">No transactions yet.</td></tr>
            ) : rows.map((t) => {
              const amt = transactionAmountText(t);
              const credit = String(t.kind).toUpperCase() === 'STORE_CREDIT';
              return (
                <tr key={t.transactionId} className={loading ? 'adm-ret-row-loading' : undefined}>
                  <td data-label="Date" className="combo-table-small combo-nowrap">{formatReturnDate(t.createdAt, true) || '—'}</td>
                  <td data-label="Type"><span className={`badge ${credit ? 'blue' : 'saffron'}`}>{kindLabel(t.kind)}</span></td>
                  <td data-label="Amount" className={`text-right combo-nowrap adm-rw-amt is-${amt.sign}`}>{amt.text}</td>
                  <td data-label="Balance after" className="text-right combo-nowrap">{balanceAfterText(t)}</td>
                  <td data-label="Credit value" className="text-right combo-nowrap">{credit && t.credit ? formatCharge(t.credit) : '—'}</td>
                  <td data-label="Reason">{reasonText(t.reason)}</td>
                  <td data-label="Order" className="combo-nowrap">{t.orderNumber || '—'}</td>
                  <td data-label="Note" className="adm-rw-note">{t.note || '—'}</td>
                  <td data-label="Transaction" className="adm-ret-mono" title={t.transactionId}><span className="adm-rw-id-short">{t.transactionId.slice(0, 8)}</span><span className="adm-rw-id-full">{t.transactionId}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="combo-pager">
        <div><PageSummary loading={loading} total={totalElements}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
        <div className="combo-pager-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page">
            <option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option><option value={100}>100 / page</option>
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} /> Prev</button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next <ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  );
}
