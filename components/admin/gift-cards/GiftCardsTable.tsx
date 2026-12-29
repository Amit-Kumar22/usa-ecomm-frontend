'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { Ban, ChevronLeft, ChevronRight, Gift, Undo2 } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { adminCardStatusInfo, canDisableCard, canRefundCard, maskedCode, sourceText } from '../../../lib/admin-gift-cards';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import type { AdminGiftCard } from '../../../types/admin-gift-card.types';

interface Props {
  rows: AdminGiftCard[];
  loading: boolean;
  filtered: boolean;
  canManage: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (card: AdminGiftCard) => void;
  onDisable: (card: AdminGiftCard) => void;
  onRefund: (card: AdminGiftCard) => void;
}

const COLS = 10;

export default function GiftCardsTable({ rows, loading, filtered, canManage, page, size, totalElements, totalPages, onPageChange, onSizeChange, onView, onDisable, onRefund }: Props) {
  return (
    <>
      <div className="table-wrap" aria-busy={loading}>
        <table className="data-table combo-table adm-rw-table adm-gc-table">
          <thead>
            <tr>
              <th>Recipient</th><th>Email</th><th className="text-right">Amount</th><th>Card code</th><th>Sender</th>
              <th>Created</th><th>Expires</th><th>Status</th><th>Source</th><th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 6 }, (_, i) => <tr key={`s${i}`} aria-hidden="true">{Array.from({ length: COLS }, (__, j) => <td key={j}><span className="skeleton adm-ret-skel" /></td>)}</tr>)
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLS} className="muted combo-table-state">
                  <Gift size={22} aria-hidden="true" />
                  <div>{filtered ? 'No gift cards match this search or filter.' : 'No gift cards yet.'}</div>
                </td>
              </tr>
            ) : rows.map((card) => {
              const status = adminCardStatusInfo(card);
              const who = card.recipientName || card.recipientEmail || maskedCode(card);
              return (
                <tr key={card.giftCardId} className={loading ? 'adm-ret-row-loading' : undefined}>
                  <td data-label="Recipient" className="adm-gc-name">{card.recipientName || '—'}</td>
                  <td data-label="Email">{card.recipientEmail || '—'}</td>
                  <td data-label="Amount" className="text-right combo-nowrap adm-gc-amount">{formatCharge(card.amount) || '—'}</td>
                  <td data-label="Card code" className="combo-nowrap adm-gc-last4">{maskedCode(card)}</td>
                  <td data-label="Sender">{card.senderName || '—'}</td>
                  <td data-label="Created" className="combo-table-small">{formatReturnDate(card.createdAt) || '—'}</td>
                  <td data-label="Expires" className="combo-table-small">{formatReturnDate(card.expiresAt) || 'Never'}</td>
                  <td data-label="Status"><span className={`badge ${status.tone}`}>{status.label}</span></td>
                  <td data-label="Source">{sourceText(card.source)}</td>
                  <td data-label="Actions">
                    <AdminRowActions
                      view={{ onClick: () => onView(card), ariaLabel: `View gift card for ${who}` }}
                      menuLabel={`More actions for ${who}`}
                      items={[
                        { label: 'Refund purchase', icon: <Undo2 size={14} />, onClick: () => onRefund(card), hidden: !canManage || !canRefundCard(card) },
                        { label: 'Disable card', icon: <Ban size={14} />, danger: true, onClick: () => onDisable(card), hidden: !canManage || !canDisableCard(card) },
                      ]}
                    />
                  </td>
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
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} /> Prev</button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next <ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  );
}
