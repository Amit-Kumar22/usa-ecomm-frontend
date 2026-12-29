'use client';

import React from 'react';
import PageSummary from '../admin/PageSummary';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Package,
} from 'lucide-react';
import OrderStatusBadge from './OrderStatusBadge';
import {
  flaggedTone,
  formatDateTime,
  formatTotal,
  orderRisk,
  reviewReasonLabel,
  shortId,
} from '../../lib/admin-orders';
import type {
  AdminOrderSummary,
  OrderSortDirection,
  OrderSortField,
} from '../../types/admin-orders.types';

const COLUMN_COUNT = 10;

interface OrdersTableProps {
  orders: AdminOrderSummary[];
  loading: boolean;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  sortField: OrderSortField;
  sortDirection: OrderSortDirection;
  onSort: (field: OrderSortField) => void;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (order: AdminOrderSummary) => void;
  canView: boolean;
}

function SortIndicator({ active, direction }: { active: boolean; direction: OrderSortDirection }) {
  if (!active) return <ChevronDown size={13} style={{ opacity: 0.25 }} />;
  return direction === 'ASC' ? <ChevronUp size={13} /> : <ChevronDown size={13} />;
}

export default function OrdersTable({
  orders,
  loading,
  meta,
  sortField,
  sortDirection,
  onSort,
  onPageChange,
  onSizeChange,
  onView,
  canView,
}: OrdersTableProps) {
  const sortableHeader = (field: OrderSortField, label: string) => (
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
              {sortableHeader('orderNumber', 'Order')}
              <th>Customer</th>
              {sortableHeader('createdAt', 'Order Date')}
              <th>Destination</th>
              {sortableHeader('totalMinor', 'Total')}
              <th>Payment</th>
              <th>Order Status</th>
              <th>Risk Score</th>
              <th>Flagged</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 0 ? 90 : 56, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Package size={22} /></span>
                    <b>No orders found</b>
                    <span>Try adjusting your filters or date range.</span>
                  </div>
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const flagged = order.flagged === true;
                const risk = orderRisk(order.riskScore);
                return (
                  <tr key={order.publicId || order.orderNumber}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.orderNumber || '—'}</div>
                      <span className="mono" style={{ fontSize: 11, opacity: 0.7 }} title={order.publicId || undefined}>
                        {shortId(order.publicId, 12)}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{order.customerName || '—'}</div>
                      <span style={{ fontSize: 11, opacity: 0.75 }} title={order.customerEmail || undefined}>
                        {order.customerEmail || '—'}
                      </span>
                    </td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(order.createdAt)}</td>
                    <td>
                      {order.shipToState || order.destinationCountry ? (
                        <span className="badge gray">
                          {[order.destinationCountry, order.shipToState].filter(Boolean).join(' · ')}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{formatTotal(order.total, order.totalMinor)}</td>
                    <td><OrderStatusBadge value={order.paymentStatus} kind="payment" /></td>
                    <td><OrderStatusBadge value={order.status} kind="order" /></td>
                    <td>
                      {risk
                        ? <span className={`badge ${risk.tone}`} title={risk.label}>{order.riskScore}</span>
                        : <span className="muted">—</span>}
                    </td>
                    <td>
                      {flagged ? (
                        <span className={`badge ${flaggedTone(true)}`} title="Flagged for review">
                          <AlertTriangle size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                          {order.reviewReason ? reviewReasonLabel(order.reviewReason) : 'Flagged'}
                        </span>
                      ) : (
                        <span className="badge gray">No</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(order)}
                          title="View order details"
                          aria-label="View order details"
                          disabled={!canView}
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
          <PageSummary loading={loading} total={meta.totalElements}>Showing page <b>{meta.totalPages === 0 ? 0 : meta.page + 1}</b> of <b>{meta.totalPages}</b> ({meta.totalElements} total order{meta.totalElements === 1 ? '' : 's'})</PageSummary>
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
