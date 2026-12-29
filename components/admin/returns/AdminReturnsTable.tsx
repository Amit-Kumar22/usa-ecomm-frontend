'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, ClipboardCheck, Download, FileUp, PackageCheck, Wallet, XCircle } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { adminReturnActions, returnLineName } from '../../../lib/admin-returns';
import { formatReturnDate, reasonLabel, refundMethodLabel, returnStatusInfo, shortReturnId } from '../../../lib/returns';
import { formatCharge } from '../../../lib/currency';
import type { AdminOrder } from '../../../types/admin-orders.types';
import type { AdminReturn } from '../../../types/admin-return.types';
import type { AdminReturnModalKind } from './AdminReturnDetails';

interface AdminReturnsTableProps {
  rows: AdminReturn[];
  orders: Record<string, AdminOrder | null | undefined>;
  /** ADMIN / SUPER_ADMIN: may refund. */
  canManage: boolean;
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (record: AdminReturn) => void;
  onAction: (record: AdminReturn, kind: AdminReturnModalKind) => void;
  onDownload: (record: AdminReturn) => void;
}

const COLUMNS = 10;

export default function AdminReturnsTable({
  rows, orders, canManage, loading, page, size, totalElements, totalPages, onPageChange, onSizeChange, onView, onAction, onDownload,
}: AdminReturnsTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table combo-table adm-ret-table">
          <thead>
            <tr>
              <th>Return</th>
              <th>Order</th>
              <th>Customer</th>
              <th>Products</th>
              <th>Reason</th>
              <th>Expected refund</th>
              <th>Refund method</th>
              <th>Status</th>
              <th>Requested</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 5 }, (_, i) => (
                <tr key={`s${i}`} aria-hidden="true">{Array.from({ length: COLUMNS }, (__, j) => <td key={j}><span className="skeleton adm-ret-skel" /></td>)}</tr>
              ))
            ) : rows.length === 0 ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">No returns match this filter.</td></tr>
            ) : rows.map((r) => {
              const order = r.orderId ? orders[r.orderId] : null;
              const status = returnStatusInfo(r.status);
              const a = adminReturnActions(r);
              const lines = r.items ?? [];
              const units = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
              const names = lines.map((l) => {
                const info = returnLineName(order, l.variantId);
                return `${info.name}${info.variant ? ` (${info.variant})` : ''} × ${l.quantity ?? '—'}`;
              });
              return (
                <tr key={r.returnId} className={loading ? 'adm-ret-row-loading' : undefined}>
                  <td><button type="button" className="adm-ret-link adm-ret-mono" onClick={() => onView(r)} title={r.returnId}>{shortReturnId(r.returnId)}</button></td>
                  <td className="combo-nowrap">{r.orderNumber || '—'}</td>
                  <td>
                    {order === undefined ? <span className="muted">…</span> : order ? (
                      <div className="adm-ret-customer"><b>{order.customerName || '—'}</b>{order.customerEmail && <small>{order.customerEmail}</small>}</div>
                    ) : '—'}
                  </td>
                  <td title={names.join('\n')}>
                    <div className="adm-ret-products">{order ? names[0] || '—' : `${lines.length} line${lines.length === 1 ? '' : 's'}`}</div>
                    <div className="muted combo-table-small">{units} unit{units === 1 ? '' : 's'}{lines.length > 1 ? ` · ${lines.length} products` : ''}</div>
                  </td>
                  <td>{reasonLabel(r.reason) || '—'}</td>
                  <td className="combo-nowrap combo-strong">{r.expectedRefund ? formatCharge(r.expectedRefund) : '—'}</td>
                  <td className="combo-table-small">{refundMethodLabel(r.refundMethod) || '—'}</td>
                  <td><span className={`badge ${status.tone}`}>{status.label}</span></td>
                  <td className="combo-table-small">{formatReturnDate(r.createdAt) || '—'}</td>
                  <td>
                    <AdminRowActions
                      view={{ onClick: () => onView(r), title: 'View details' }}
                      menuLabel={`More actions for return ${shortReturnId(r.returnId)}`}
                      items={[
                        { label: 'Approve', icon: <ClipboardCheck size={14} />, onClick: () => onAction(r, 'approve'), hidden: !a.approve },
                        { label: 'Reject', icon: <XCircle size={14} />, onClick: () => onAction(r, 'reject'), danger: true, hidden: !a.reject },
                        { label: r.hasLabel ? 'Replace label' : 'Upload label', icon: <FileUp size={14} />, onClick: () => onAction(r, 'label'), hidden: !a.uploadLabel },
                        { label: 'Download label', icon: <Download size={14} />, onClick: () => onDownload(r), hidden: !a.downloadLabel },
                        { label: 'Mark received', icon: <PackageCheck size={14} />, onClick: () => onAction(r, 'receive'), hidden: !a.receive },
                        { label: 'Process refund', icon: <Wallet size={14} />, onClick: () => onAction(r, 'refund'), hidden: !a.refund || !canManage },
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
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} /> Prev</button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next <ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  );
}
