'use client';

import React from 'react';
import { ExternalLink, MapPin, Package, Truck } from 'lucide-react';
import OrderStatusBadge from '../../orders/OrderStatusBadge';
import { formatDateTime, formatMoney } from '../../../lib/admin-orders';
import { safeTrackingUrl } from '../../../lib/orders';
import {
  formatAddress,
  formatDimensions,
  formatWeight,
  fulfilmentStatusLabel,
  pickingProgress,
  serviceLevelLabel,
  shipmentStatusLabel,
  shipmentStatusTone,
} from '../../../lib/warehouse';
import { useWarehouseOrderDate } from '../../../hooks/use-warehouse-order-date';
import type { WarehouseOrder } from '../../../types/warehouse.types';

export default function WarehouseOrderOverview({ order }: { order: WarehouseOrder }) {
  const shipment = order.shipment;
  const orderDate = useWarehouseOrderDate(order);
  const progress = pickingProgress(shipment);
  const trackingUrl = safeTrackingUrl(shipment?.trackingUrl);

  return (
    <div className="warehouse-overview">
      <div className="warehouse-overview-main">
        <div className="warehouse-overview-heading">
          <div>
            <span className="warehouse-eyebrow">Fulfillment order</span>
            <h1>{order.orderNumber || 'Order'}</h1>
            <span className="mono warehouse-order-id">{order.orderId}</span>
            <small className="warehouse-order-id">Order date: {orderDate.date ? formatDateTime(orderDate.date) : orderDate.loading ? 'Loading…' : 'Not available'}</small>
          </div>
          <div className="warehouse-overview-badges">
            <OrderStatusBadge value={order.orderStatus} kind="order" />
            {shipment?.status && (
              <span className={`badge ${shipmentStatusTone(shipment.status)}`}>
                {shipmentStatusLabel(shipment.status)}
              </span>
            )}
            <span className={`badge ${order.serviceLevel === 'EXPRESS' ? 'saffron' : 'gray'}`}>
              {serviceLevelLabel(order.serviceLevel)}
            </span>
          </div>
        </div>

        <div className="warehouse-summary-grid">
          <div className="warehouse-summary-item">
            <span><MapPin size={13} /> Ship to</span>
            <strong>{order.shippingAddress?.fullName || '—'}</strong>
            <small>{formatAddress(order.shippingAddress)}</small>
            {order.shippingAddress?.phone && <small>{order.shippingAddress.phone}</small>}
          </div>
          <div className="warehouse-summary-item">
            <span><Package size={13} /> Parcel</span>
            <strong>{fulfilmentStatusLabel(order.orderStatus, shipment)}</strong>
            <small>{shipment?.kind === 'RESHIP' ? 'Replacement parcel' : shipment ? 'Original parcel' : 'Not created yet'}</small>
            {shipment?.shipmentId && <small className="mono">Shipment ID: {shipment.shipmentId}</small>}
            {progress.required > 0 && <small>{progress.picked}/{progress.required} units picked</small>}
          </div>
          <div className="warehouse-summary-item">
            <span><Truck size={13} /> Courier</span>
            <strong>{shipment?.carrier || shipment?.provider || 'Not booked'}</strong>
            <small>Provider: {shipment?.provider || '—'}</small>
            <small>{shipment?.trackingNumber || 'No tracking number yet'}</small>
            {shipment?.shippingCost && (shipment.shippingCost.amount != null || shipment.shippingCost.amountMinor != null) && (
              <small>
                Shipping cost: {formatMoney({
                  amount: shipment.shippingCost.amount != null ? String(shipment.shippingCost.amount) : (Number(shipment.shippingCost.amountMinor) / 100).toFixed(2),
                  amountMinor: typeof shipment.shippingCost.amountMinor === 'number'
                    ? shipment.shippingCost.amountMinor
                    : Math.round(Number(shipment.shippingCost.amount) * 100),
                  currency: shipment.shippingCost.currency || 'USD',
                })}
              </small>
            )}
            {trackingUrl && (
              <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
                Open tracking <ExternalLink size={11} />
              </a>
            )}
          </div>
          <div className="warehouse-summary-item">
            <span><Package size={13} /> Packing</span>
            <strong>{formatWeight(shipment?.grossWeightG)}</strong>
            {shipment?.netWeightG != null && <small>Net weight: {formatWeight(shipment.netWeightG)}</small>}
            <small>{formatDimensions(shipment)}</small>
            <small>{shipment?.boxName || 'Box not named'}</small>
          </div>
        </div>
      </div>
    </div>
  );
}
