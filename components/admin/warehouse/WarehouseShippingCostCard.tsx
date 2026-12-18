'use client';

import React, { useEffect, useState } from 'react';
import { DollarSign, Loader2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage } from '../../../lib/warehouse';
import { updateWarehouseShipmentCost, warehouseService } from '../../../services/warehouse.service';
import type { ShipmentCostRequest, WarehouseOrder } from '../../../types/warehouse.types';

interface WarehouseShippingCostCardProps {
  order: WarehouseOrder;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

function initialAmount(order: WarehouseOrder): string {
  const cost = order.shipment?.shippingCost;
  if (typeof cost?.amountMinor === 'number') return (cost.amountMinor / 100).toFixed(2);
  return cost?.amount == null ? '' : String(cost.amount);
}

function initialCurrency(order: WarehouseOrder): ShipmentCostRequest['currency'] {
  return order.shipment?.shippingCost?.currency === 'INR' ? 'INR' : 'USD';
}

export default function WarehouseShippingCostCard({
  order,
  notify,
  onUpdated,
}: WarehouseShippingCostCardProps) {
  const { accessToken } = useAuth();
  const shipmentId = order.shipment?.shipmentId ?? '';
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => initialAmount(order));
  const [currency, setCurrency] = useState<ShipmentCostRequest['currency']>(() => initialCurrency(order));
  const [busy, setBusy] = useState(false);
  const currentCost = order.shipment?.shippingCost;
  const amountValid = /^\d+(?:\.\d{1,2})?$/.test(amount.trim())
    && Number.isSafeInteger(Math.round(Number(amount) * 100));

  useEffect(() => {
    setAmount(initialAmount(order));
    setCurrency(initialCurrency(order));
  }, [order.shipment?.shipmentId, currentCost?.amount, currentCost?.amountMinor, currentCost?.currency]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!shipmentId || !amountValid || busy || !accessToken) return;
    const amountMinor = Math.round(Number(amount) * 100);
    setBusy(true);
    try {
      const currentOrder = await warehouseService.getOrder(order.orderId, accessToken);
      if (currentOrder.shipment?.shipmentId !== shipmentId) {
        onUpdated(currentOrder);
        setOpen(false);
        notify('error', 'The current open shipment changed. Details were refreshed; review the new shipment before updating its cost.');
        return;
      }

      await updateWarehouseShipmentCost(shipmentId, { amount: amountMinor, currency }, accessToken);
      setOpen(false);
      try {
        const updatedOrder = await warehouseService.getOrder(order.orderId, accessToken);
        onUpdated(updatedOrder);
        notify('success', 'Shipping cost updated.');
      } catch {
        notify('success', 'Shipping cost saved. Shipment details could not be refreshed; use Refresh to reload them.');
      }
    } catch (cause: unknown) {
      notify('error', errorMessage(cause, 'Could not update shipping cost.'));
    } finally {
      setBusy(false);
    }
  };

  const displayedCost = currentCost
    ? `${currentCost.currency || '—'} ${currentCost.amountMinor != null
      ? (currentCost.amountMinor / 100).toFixed(2)
      : currentCost.amount ?? '—'}`
    : 'Not entered';

  return (
    <>
      <section className="panel warehouse-card">
        <div className="panel-head">
          <h3><DollarSign size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Shipping Cost</h3>
          <strong>{displayedCost}</strong>
        </div>
        <p className="warehouse-note" style={{ marginTop: 0 }}>
          Shipment {shipmentId || 'not assigned'} · Amount is sent to the backend in minor currency units.
        </p>
        <button type="button" className="btn ghost small" onClick={() => setOpen(true)} disabled={!shipmentId}>
          {currentCost ? 'Update Shipping Cost' : 'Add Shipping Cost'}
        </button>
      </section>

      {open && (
        <div className="modal-backdrop" onClick={() => !busy && setOpen(false)}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="warehouse-shipping-cost-title"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submit}
            style={{ maxWidth: 440 }}
          >
            <h3 id="warehouse-shipping-cost-title">Update Shipping Cost</h3>
            <p className="muted" style={{ marginBottom: 14 }}>Shipment ID: <strong>{shipmentId}</strong></p>
            <label className="field">Shipping cost *
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                disabled={busy}
                placeholder="34.50"
              />
            </label>
            <label className="field">Currency *
              <select value={currency} onChange={(event) => setCurrency(event.target.value as ShipmentCostRequest['currency'])} disabled={busy}>
                <option value="USD">USD</option>
                <option value="INR">INR</option>
              </select>
            </label>
            <p className="warehouse-note">The entered amount is converted to minor units (for example, 34.50 → 3450).</p>
            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn primary" disabled={!amountValid || busy}>
                {busy ? <Loader2 size={14} className="spin" /> : <DollarSign size={14} />}
                {busy ? 'Saving…' : 'Save Cost'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
