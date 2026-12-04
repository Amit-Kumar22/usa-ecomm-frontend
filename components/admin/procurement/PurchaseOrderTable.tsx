'use client';

import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Eye,
} from 'lucide-react';
import PurchaseOrderStatusBadge from './PurchaseOrderStatusBadge';
import { formatDateOnly } from '../../../lib/procurement';
import { formatDateTime, formatMoney, shortId } from '../../../lib/payments';
import type {
  PurchaseOrder,
  PurchaseOrderSortField,
  SortDirection,
} from '../../../types/procurement.types';

const COLUMN_COUNT = 8;

interface PurchaseOrderTableProps {
  orders: PurchaseOrder[];
  loading: boolean;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  sortField: PurchaseOrderSortField;
  sortDirection: SortDirection;
  onSort: (field: PurchaseOrderSortField) => void;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (order: PurchaseOrder) => void;
}

function SortIndicator({ active, direction }: { active: boolean; direction: SortDirection }) {
  if (!active) return <ChevronDown size={13} style={{ opacity: 0.25 }} />;
  return direction === 'ASC' ? <ChevronUp size={13} /> : <ChevronDown size={13} />;
}

function itemQuantity(order: PurchaseOrder): number {
  return (order.items ?? []).reduce((sum, item) => sum + (item.qtyOrdered ?? 0), 0);
}

export default function PurchaseOrderTable({
  orders,
  loading,
  meta,
  sortField,
  sortDirection,
  onSort,
  onPageChange,
  onSizeChange,
  onView,
}: PurchaseOrderTableProps) {
  const sortableHeader = (field: PurchaseOrderSortField, label: string) => (
    <th key={field}>
      <button
        type="button"
        onClick={() => onSort(field)}
        aria-sort={sortField === field ? (sortDirection === 'ASC' ? 'ascending' : 'descending') : 'none'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          background: 'none',
          border: 0,
          padding: 0,
          font: 'inherit',
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        {label}
        <SortIndicator active={sortField === field} direction={sortDirection} />
      </button>
    </th>
  );

  return (
    <>
      <div className="table-wrap">
        <table className="data-table payment-table">
          <thead>
            <tr>
              {sortableHeader('poNumber', 'PO Number')}
              <th>Supplier</th>
              {sortableHeader('status', 'Status')}
              {sortableHeader('expectedDate', 'Expected')}
              <th>Items</th>
              <th>Total</th>
              {sortableHeader('createdAt', 'Created')}
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 0 ? 100 : 60, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><ClipboardList size={22} /></span>
                    <b>No purchase orders found</b>
                    <span>Try a different PO number, supplier or status.</span>
                  </div>
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const lineCount = order.items?.length ?? 0;
                const qty = itemQuantity(order);
                return (
                  <tr key={order.publicId || order.poNumber}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.poNumber || '—'}</div>
                      <span className="mono" style={{ fontSize: 11, opacity: 0.7 }} title={order.publicId || undefined}>
                        {shortId(order.publicId, 12)}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{order.supplierName || '—'}</td>
                    <td><PurchaseOrderStatusBadge status={order.status} /></td>
                    <td style={{ fontSize: 12 }}>{formatDateOnly(order.expectedDate)}</td>
                    <td style={{ fontSize: 12 }}>
                      {lineCount} line{lineCount === 1 ? '' : 's'}
                      {qty > 0 ? <span className="muted" style={{ display: 'block', fontSize: 11 }}>{qty} units</span> : null}
                    </td>
                    <td style={{ fontWeight: 600 }}>{formatMoney(order.total)}</td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(order.createdAt)}</td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(order)}
                          title="View purchase order"
                          aria-label="View purchase order"
                        >
                          <Eye size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination">
        <div>
          Showing page <b>{meta.totalPages === 0 ? 0 : meta.page + 1}</b> of <b>{meta.totalPages}</b>{' '}
          ({meta.totalElements} total purchase order{meta.totalElements === 1 ? '' : 's'})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={meta.size || 20}
            onChange={(event) => onSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button
            type="button"
            className="btn ghost small"
            disabled={meta.page <= 0 || loading}
            onClick={() => onPageChange(meta.page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={meta.page + 1 >= meta.totalPages || loading}
            onClick={() => onPageChange(meta.page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
