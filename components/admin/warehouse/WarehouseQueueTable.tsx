'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Eye, Package } from 'lucide-react';
import OrderStatusBadge from '../../orders/OrderStatusBadge';
import { formatDateTime } from '../../../lib/admin-orders';
import {
  fulfilmentStatusLabel,
  pickingProgress,
  serviceLevelLabel,
  shipmentStatusTone,
} from '../../../lib/warehouse';
import type { WarehouseOrderPage } from '../../../types/warehouse.types';

interface WarehouseQueueTableProps {
  data: WarehouseOrderPage;
  loading: boolean;
  /** Shown in place of the empty state when the list could not be loaded. */
  error?: string;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}

export default function WarehouseQueueTable({
  data,
  loading,
  error,
  onPageChange,
  onSizeChange,
}: WarehouseQueueTableProps) {
  return (
    <>
      {data.limited && (
        <p className="warehouse-note">
          Filter scan was capped. Narrow the order status or date range for complete results.
        </p>
      )}
      <div className="table-wrap">
        <table className="data-table payment-table warehouse-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Order date</th>
              <th>Destination</th>
              <th>Service</th>
              <th>Order Status</th>
              <th>Shipment</th>
              <th>Progress</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`warehouse-skeleton-${row}`}>
                  {Array.from({ length: 9 }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 0 ? 92 : 58, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : error && data.content.length === 0 ? (
              <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 32 }}>Orders could not be loaded.</td></tr>
            ) : data.content.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Package size={22} /></span>
                    <b>No fulfillment orders found</b>
                    <span>Try another status, shipment state or date range.</span>
                  </div>
                </td>
              </tr>
            ) : (
              data.content.map((row) => {
                const progress = pickingProgress(row.shipment);
                return (
                  <tr key={row.orderId || row.orderNumber}>
                    <td>
                      <Link href={`/admin/warehouse/orders/${row.orderId}`} className="warehouse-order-link">
                        {row.orderNumber || '—'}
                      </Link>
                      <span className="mono" style={{ display: 'block', fontSize: 10, opacity: 0.65 }}>{row.orderId}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{row.customerName || '—'}</div>
                      {row.shippingAddress?.city && (
                        <span style={{ fontSize: 11, opacity: 0.7 }}>
                          {[row.shippingAddress.city, row.shippingAddress.state].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(row.detail?.createdAt || row.paidAt)}</td>
                    <td>
                      {row.shipToState ? <span className="badge gray">{row.shipToState}</span> : <span className="muted">—</span>}
                    </td>
                    <td>
                      <span className={`badge ${row.serviceLevel === 'EXPRESS' ? 'saffron' : 'gray'}`}>
                        {serviceLevelLabel(row.serviceLevel)}
                      </span>
                    </td>
                    <td><OrderStatusBadge value={row.orderStatus} kind="order" /></td>
                    <td>
                      {row.shipment?.status ? (
                        <div style={{ display: 'grid', gap: 3 }}>
                          <span className={`badge ${shipmentStatusTone(row.shipment.status)}`}>
                            {fulfilmentStatusLabel(row.orderStatus, row.shipment)}
                          </span>
                          <span style={{ fontSize: 10, opacity: 0.65 }}>{row.shipment.kind === 'RESHIP' ? 'Replacement parcel' : 'Original parcel'}</span>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: 12 }}>{fulfilmentStatusLabel(row.orderStatus, null)}</span>
                      )}
                    </td>
                    <td style={{ minWidth: 120 }}>
                      {progress.required > 0 ? (
                        <div className="warehouse-progress">
                          <div><span style={{ width: `${progress.percent}%` }} /></div>
                          <small>{progress.picked}/{progress.required} units</small>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: 12 }}>Not started</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <Link
                          href={`/admin/warehouse/orders/${row.orderId}`}
                          className="icon-btn"
                          title="Open fulfillment order"
                          aria-label="Open fulfillment order"
                        >
                          <Eye size={14} />
                        </Link>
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
          <PageSummary loading={loading} total={data.totalElements} error={error}>Showing page <b>{data.totalPages === 0 ? 0 : data.page + 1}</b> of <b>{data.totalPages}</b> ({data.totalElements} total order{data.totalElements === 1 ? '' : 's'})</PageSummary>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={data.size || 20}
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
            disabled={data.page <= 0 || loading}
            onClick={() => onPageChange(data.page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={data.page + 1 >= data.totalPages || loading}
            onClick={() => onPageChange(data.page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
