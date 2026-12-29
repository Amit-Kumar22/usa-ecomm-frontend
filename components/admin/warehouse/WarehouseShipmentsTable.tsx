'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Eye, Package, Truck } from 'lucide-react';
import { formatDateTime } from '../../../lib/admin-orders';
import {
  formatDimensions,
  formatWeight,
  pickingProgress,
  shipmentKindLabel,
  shipmentStatusLabel,
  shipmentStatusTone,
} from '../../../lib/warehouse';
import type { WarehouseShipmentPage } from '../../../types/warehouse.types';

interface WarehouseShipmentsTableProps {
  data: WarehouseShipmentPage;
  loading: boolean;
  /** Shown in place of the empty state when the list could not be loaded. */
  error?: string;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onOpen: (row: WarehouseShipmentPage['content'][number]) => void;
}

export default function WarehouseShipmentsTable({
  data,
  loading,
  error,
  onPageChange,
  onSizeChange,
  onOpen,
}: WarehouseShipmentsTableProps) {
  return (
    <>
      {data.limited && (
        <p className="warehouse-note">
          Shipment scan was capped. Narrow the search, carrier or status filter for complete results.
        </p>
      )}
      <div className="table-wrap">
        <table className="data-table payment-table warehouse-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Shipment ID</th>
              <th>Type</th>
              <th>Carrier / Provider</th>
              <th>Tracking Number</th>
              <th>Shipment Status</th>
              <th>Shipped Date</th>
              <th>Dimensions</th>
              <th>Weight</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`shipment-skeleton-${row}`}>
                  {Array.from({ length: 10 }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 0 ? 92 : 58, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : error && data.content.length === 0 ? (
              <tr><td colSpan={10} className="muted" style={{ textAlign: 'center', padding: 32 }}>Shipments could not be loaded.</td></tr>
            ) : data.content.length === 0 ? (
              <tr>
                <td colSpan={10}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Package size={22} /></span>
                    <b>No shipments found</b>
                    <span>Shipments appear here once picking has started for a paid order.</span>
                  </div>
                </td>
              </tr>
            ) : (
              data.content.map((row) => {
                const shipment = row.shipment;
                const progress = pickingProgress(shipment);
                return (
                  <tr key={shipment.shipmentId || row.orderId}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.orderNumber || '—'}</div>
                      <span className="mono" style={{ display: 'block', fontSize: 10, opacity: 0.65 }}>{row.orderId}</span>
                    </td>
                    <td>
                      <span className="mono" style={{ fontSize: 11 }}>{shipment.shipmentId || '—'}</span>
                      {progress.required > 0 && (
                        <span style={{ display: 'block', fontSize: 10, opacity: 0.65 }}>
                          {progress.picked}/{progress.required} units
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${shipment.kind === 'RESHIP' ? 'saffron' : 'gray'}`}>
                        {shipmentKindLabel(shipment.kind)}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                        <Truck size={13} style={{ opacity: 0.6 }} />
                        <span>{shipment.carrier || '—'}</span>
                      </div>
                      <span style={{ fontSize: 10, opacity: 0.65 }}>{shipment.provider || '—'}</span>
                    </td>
                    <td>
                      {shipment.trackingNumber ? (
                        <span className="mono" style={{ fontSize: 11 }}>{shipment.trackingNumber}</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${shipmentStatusTone(shipment.status)}`}>
                        {shipmentStatusLabel(shipment.status)}
                      </span>
                    </td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(shipment.shippedAt)}</td>
                    <td style={{ fontSize: 11.5 }}>{formatDimensions(shipment)}</td>
                    <td style={{ fontSize: 11.5 }}>
                      <div>{formatWeight(shipment.grossWeightG)}</div>
                      <span style={{ fontSize: 10, opacity: 0.65 }}>net {formatWeight(shipment.netWeightG)}</span>
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Open shipment details"
                          aria-label="Open shipment details"
                          onClick={() => onOpen(row)}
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
          <PageSummary loading={loading} total={data.totalElements} error={error}>Showing page <b>{data.totalPages === 0 ? 0 : data.page + 1}</b> of <b>{data.totalPages}</b> ({data.totalElements} shipment{data.totalElements === 1 ? '' : 's'})</PageSummary>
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
