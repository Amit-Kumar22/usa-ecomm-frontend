'use client';

import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ScanLine } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { isWarehouseRole } from '../../../lib/authHelpers';
import {
  errorMessage,
  errorStatus,
  pickLineRemaining,
  pickingProgress,
  warehouseApiErrorCode,
  warehouseErrorCode,
} from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { WarehouseOrder } from '../../../types/warehouse.types';

/** Messages for POST /warehouse/orders/{orderId}/start-picking failures; each 409 code on its own. */
const START_PICKING_CONFLICTS: Record<string, string> = {
  STOCK_NOT_ALLOCATED: 'Pre-order ka stock abhi allocate nahi hua',
  NO_OPEN_SHIPMENT: 'No open shipment is available for this order.',
  INSUFFICIENT_STOCK: 'Insufficient stock available for picking.',
  SHIPMENT_STATE_CONFLICT: 'Shipment state conflict. Please refresh and try again.',
};

export function startPickingErrorMessage(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 409) {
    return START_PICKING_CONFLICTS[warehouseApiErrorCode(cause)] ?? errorMessage(cause, 'Could not start picking.');
  }
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'Access denied. Starting picking requires WAREHOUSE_STAFF, ADMIN or SUPER_ADMIN.';
  if (status === 404) return 'This order was not found. Refresh the queue and try again.';
  return errorMessage(cause, 'Could not start picking.');
}

interface WarehousePickingCardProps {
  order: WarehouseOrder;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

export default function WarehousePickingCard({ order, notify, onUpdated }: WarehousePickingCardProps) {
  const { accessToken, logout, isAdmin, user } = useAuth();
  // The endpoint requires a warehouse or admin role (403 otherwise, which is still handled).
  const mayStartPicking = isAdmin || isWarehouseRole(user?.role);
  const shipment = order.shipment;
  const progress = pickingProgress(shipment);
  const status = shipment?.status;
  // A replacement (reship) parcel is created READY with no pick lines; start-picking builds them.
  const awaitingPickList = Boolean(shipment && status === 'READY' && progress.required === 0);
  const canStart = mayStartPicking && (shipment
    ? awaitingPickList
    : ['PAID', 'PROCESSING'].includes(order.orderStatus));
  const canScan = Boolean(shipment && ['READY', 'PICKING'].includes(status ?? '') && !progress.complete);
  const [code, setCode] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  // Blocks a second start-picking request from a fast double click before `busy` re-renders.
  const startingRef = useRef(false);

  const startPicking = async () => {
    if (!order.orderId || busy || startingRef.current) return;
    startingRef.current = true;
    setBusy(true);
    try {
      // 200: the order after the request (pick list built by the server, FEFO; PAID -> PROCESSING).
      const started = await warehouseService.startPicking(order.orderId, accessToken);
      const returned = started.orderId ? started : null;
      if (returned) onUpdated(returned);
      // Reload so the pick list and status shown are the server's latest, as before.
      try {
        onUpdated(await warehouseService.getOrder(order.orderId, accessToken));
      } catch (cause) {
        if (!returned) {
          notify('error', `Picking started, but the updated pick list could not be loaded: ${errorMessage(cause, 'refresh failed')}`);
          return;
        }
      }
      notify('success', 'Pick list created using first-expiry-first-out batches.');
    } catch (cause) {
      // Nothing was started and the order is unchanged; it can be picked once the conflict clears.
      notify('error', startPickingErrorMessage(cause));
      if (errorStatus(cause) === 401) logout();
    } finally {
      startingRef.current = false;
      setBusy(false);
    }
  };

  const submitScan = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || !canScan || busy) return;
    setBusy(true);
    try {
      const updated = await warehouseService.scan(order.orderId, {
        code: trimmed,
        ...(batchNo.trim() ? { batchNo: batchNo.trim() } : {}),
        quantity,
      }, accessToken);
      onUpdated(updated);
      setCode('');
      setQuantity(1);
      notify('success', `Scanned ${quantity} unit${quantity === 1 ? '' : 's'} of ${trimmed}.`);
    } catch (cause) {
      const codeValue = warehouseErrorCode(cause);
      if (codeValue.includes('BATCH')) {
        notify('error', 'This item comes from more than one batch. Enter the batch number and scan again.');
      } else {
        notify('error', errorMessage(cause, 'Scan could not be recorded. Check the pick list before retrying.'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><ScanLine size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Picking</h3>
        <span className="muted" style={{ fontSize: 12 }}>
          {progress.required > 0 ? `${progress.picked}/${progress.required} units` : 'Not started'}
        </span>
      </div>

      {(!shipment || awaitingPickList) && (
        <div className="warehouse-empty-action">
          <p>{shipment
            ? 'Start picking to generate the first-expiry-first-out pick list for this replacement parcel.'
            : 'Start picking to generate the first-expiry-first-out pick list and move the order to processing.'}</p>
          <button type="button" className="btn primary small" onClick={startPicking} disabled={!canStart || busy}>
            {busy ? <Loader2 size={14} className="spin" /> : <ScanLine size={14} />}
            {busy ? 'Starting…' : 'Start Picking'}
          </button>
        </div>
      )}

      {shipment && !awaitingPickList && (
        <>
          <div className="warehouse-progress warehouse-progress-large">
            <div><span style={{ width: `${progress.percent}%` }} /></div>
            <small>{progress.percent}% picked · {progress.picked} of {progress.required} units</small>
          </div>

          {progress.complete ? (
            <div className="warehouse-callout success">
              <CheckCircle2 size={15} /> Pick list complete. Continue to packing.
            </div>
          ) : (
            <form className="warehouse-scan-form" onSubmit={submitScan}>
              <label>
                <span>SKU or barcode</span>
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="Scan item code"
                  maxLength={64}
                  autoFocus
                  disabled={!canScan || busy}
                />
              </label>
              <label>
                <span>Batch (optional)</span>
                <input
                  value={batchNo}
                  onChange={(event) => setBatchNo(event.target.value)}
                  placeholder="Batch number"
                  maxLength={64}
                  disabled={!canScan || busy}
                />
              </label>
              <label className="warehouse-qty-field">
                <span>Qty</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={quantity}
                  onChange={(event) => setQuantity(Math.min(99, Math.max(1, Number(event.target.value) || 1)))}
                  disabled={!canScan || busy}
                />
              </label>
              <button type="submit" className="btn primary small" disabled={!canScan || busy || !code.trim()}>
                {busy ? <Loader2 size={14} className="spin" /> : <ScanLine size={14} />}
                {busy ? 'Saving…' : 'Scan'}
              </button>
            </form>
          )}

          <div className="warehouse-callout warning">
            <AlertTriangle size={15} /> Every scan counts. Do not scan the same item twice without checking the pick list.
          </div>

          <div className="table-wrap">
            <table className="data-table warehouse-pick-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU / Barcode</th>
                  <th>Batch</th>
                  <th>Expiry</th>
                  <th>Required</th>
                  <th>Picked</th>
                  <th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {(shipment.picks ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7}><span className="muted">No pick lines are available yet.</span></td>
                  </tr>
                ) : (
                  (shipment.picks ?? []).map((line, index) => {
                    const remaining = pickLineRemaining(line);
                    return (
                      <tr key={`${line.sku || line.barcode || 'line'}-${line.batchNo || index}`}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{line.productName || '—'}</div>
                          {line.variantName && <span style={{ fontSize: 11, opacity: 0.7 }}>{line.variantName}</span>}
                        </td>
                        <td>
                          <div style={{ fontSize: 12 }}>{line.sku || '—'}</div>
                          {line.barcode && <span className="mono" style={{ fontSize: 10, opacity: 0.7 }}>{line.barcode}</span>}
                        </td>
                        <td style={{ fontSize: 12 }}>{line.batchNo || '—'}</td>
                        <td style={{ fontSize: 12 }}>{line.expiryDate || '—'}</td>
                        <td>{line.required}</td>
                        <td>{line.picked}</td>
                        <td>
                          <span className={`badge ${remaining === 0 ? 'green' : 'saffron'}`}>{remaining === 0 ? 'Complete' : remaining}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
