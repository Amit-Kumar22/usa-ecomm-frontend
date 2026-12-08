'use client';

import React, { useState } from 'react';
import { AlertTriangle, Loader2, Send } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  errorMessage,
  hasWarehouseErrorCode,
} from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { WarehouseOrder } from '../../../types/warehouse.types';

interface WarehouseShipCardProps {
  order: WarehouseOrder;
  documentsCount: number;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

export default function WarehouseShipCard({
  order,
  documentsCount,
  notify,
  onUpdated,
}: WarehouseShipCardProps) {
  const { accessToken } = useAuth();
  const shipment = order.shipment;
  const shipmentId = shipment?.shipmentId;
  const booked = shipment?.status === 'BOOKED';
  const priorNoticeMissing = Boolean(shipment?.priorNoticeRequired && !shipment.priorNoticeNumber);
  const documentsMissing = documentsCount === 0;
  const canShip = booked && !priorNoticeMissing && !documentsMissing;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const ship = async () => {
    if (!canShip || busy) return;
    setBusy(true);
    try {
      const currentOrder = await warehouseService.getOrder(order.orderId, accessToken);
      if (!shipmentId || currentOrder.shipment?.shipmentId !== shipmentId) {
        onUpdated(currentOrder);
        setConfirming(false);
        notify('error', 'The current open shipment changed. Details were refreshed; review the new shipment before dispatching.');
        return;
      }

      const updated = await warehouseService.ship(order.orderId, accessToken);
      setConfirming(false);
      try {
        onUpdated(await warehouseService.getOrder(order.orderId, accessToken));
        notify('success', 'Order handed over to the courier and marked as shipped.');
      } catch {
        onUpdated(updated);
        notify('success', 'Order shipped, but shipment details could not be refreshed. Use Refresh to reload them.');
      }
    } catch (cause) {
      if (hasWarehouseErrorCode(cause, 'PRIOR_NOTICE_REQUIRED')) {
        notify('error', 'Save the FDA Prior Notice confirmation number before shipping.');
      } else if (hasWarehouseErrorCode(cause, 'DOCUMENTS_REQUIRED')) {
        notify('error', 'Create the shipping documents before handing over the parcel.');
      } else {
        notify('error', errorMessage(cause, 'Could not ship the order.'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (!booked) return null;

  return (
    <section className="panel warehouse-card warehouse-ship-card">
      <div className="panel-head">
        <h3><Send size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Hand Over to Courier</h3>
        <span className="badge saffron">Final step</span>
      </div>

      <div className="warehouse-callout warning">
        <AlertTriangle size={15} /> Shipping deducts stock, moves the order to SHIPPED, emails the customer and cannot be undone.
      </div>

      {priorNoticeMissing && (
        <p className="warehouse-blocker">Save the FDA Prior Notice number before shipping.</p>
      )}
      {documentsMissing && (
        <p className="warehouse-blocker">Create the commercial invoice and packing list before shipping.</p>
      )}

      {confirming ? (
        <div className="warehouse-confirm-row">
          <span>Confirm that the parcel has been handed to the courier.</span>
          <div>
            <button type="button" className="btn primary small" onClick={ship} disabled={busy || !canShip}>
              {busy ? <Loader2 size={14} className="spin" /> : <Send size={14} />}
              {busy ? 'Shipping…' : 'Confirm Shipment'}
            </button>
            <button type="button" className="btn ghost small" onClick={() => setConfirming(false)} disabled={busy}>
              Go back
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn primary small" onClick={() => setConfirming(true)} disabled={!canShip}>
          <Send size={14} /> Ship Order
        </button>
      )}
    </section>
  );
}
