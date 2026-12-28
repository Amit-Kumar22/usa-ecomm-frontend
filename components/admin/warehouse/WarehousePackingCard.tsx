'use client';

import React, { useEffect, useState } from 'react';
import { Box, Loader2 } from 'lucide-react';
import WarehouseGiftNotice from './WarehouseGiftNotice';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage, pickingProgress } from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { WarehouseOrder } from '../../../types/warehouse.types';

interface WarehousePackingCardProps {
  order: WarehouseOrder;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

export default function WarehousePackingCard({ order, notify, onUpdated }: WarehousePackingCardProps) {
  const { accessToken } = useAuth();
  const shipment = order.shipment;
  const progress = pickingProgress(shipment);
  const status = shipment?.status ?? '';
  const canEdit = Boolean(shipment && ['READY', 'PICKING', 'PACKED'].includes(status));
  const pickingDone = progress.complete || Boolean(shipment?.picked);
  const [boxName, setBoxName] = useState('');
  const [grossWeightG, setGrossWeightG] = useState('');
  const [lengthMm, setLengthMm] = useState('');
  const [widthMm, setWidthMm] = useState('');
  const [heightMm, setHeightMm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBoxName(shipment?.boxName ?? '');
    setGrossWeightG(shipment?.grossWeightG != null ? String(shipment.grossWeightG) : '');
    setLengthMm(shipment?.lengthMm != null ? String(shipment.lengthMm) : '');
    setWidthMm(shipment?.widthMm != null ? String(shipment.widthMm) : '');
    setHeightMm(shipment?.heightMm != null ? String(shipment.heightMm) : '');
  }, [shipment?.boxName, shipment?.grossWeightG, shipment?.lengthMm, shipment?.widthMm, shipment?.heightMm]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit || !pickingDone || busy) return;

    const gross = Number(grossWeightG);
    const length = Number(lengthMm);
    const width = Number(widthMm);
    const height = Number(heightMm);

    if (![gross, length, width, height].every((value) => Number.isInteger(value) && value > 0)) {
      notify('error', 'Enter whole-number weights and dimensions greater than zero.');
      return;
    }
    if (gross > 100000 || [length, width, height].some((value) => value > 2000)) {
      notify('error', 'Weight must be at most 100,000 g and each dimension at most 2,000 mm.');
      return;
    }

    setBusy(true);
    try {
      const updated = await warehouseService.pack(order.orderId, {
        ...(boxName.trim() ? { boxName: boxName.trim() } : {}),
        grossWeightG: gross,
        heightMm: height,
        lengthMm: length,
        widthMm: width,
      }, accessToken);
      onUpdated(updated);
      notify('success', 'Packing details saved. The order is ready for booking.');
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not save packing details.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><Box size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Packing</h3>
        <span className="muted" style={{ fontSize: 12 }}>{shipment?.boxName || 'Box not named'}</span>
      </div>

      <p className="warehouse-note" style={{ marginTop: 0, marginBottom: 8 }}>
        Carrier: <strong>{shipment?.carrier || 'Not booked yet'}</strong> · Provider: <strong>{shipment?.provider || '—'}</strong>
      </p>

      <WarehouseGiftNotice gift={order.gift} compact />

      {!pickingDone && (
        <div className="warehouse-callout warning">
          Complete picking before saving packing details.
        </div>
      )}

      <form className="warehouse-form-grid" onSubmit={submit}>
        <label>
          <span>Box name</span>
          <input
            value={boxName}
            onChange={(event) => setBoxName(event.target.value)}
            maxLength={64}
            placeholder="Box M"
            disabled={!canEdit || busy}
          />
        </label>
        <label>
          <span>Gross weight (g)</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={grossWeightG}
            onChange={(event) => setGrossWeightG(event.target.value)}
            placeholder="1370"
            disabled={!canEdit || busy}
          />
        </label>
        <label>
          <span>Net weight (g)</span>
          <input
            value={shipment?.netWeightG != null ? String(shipment.netWeightG) : ''}
            placeholder="Calculated after packing"
            readOnly
            disabled
            title="Net weight is calculated by the warehouse from the picked items."
          />
        </label>
        <label>
          <span>Length (mm)</span>
          <input
            type="number"
            min={1}
            max={2000}
            value={lengthMm}
            onChange={(event) => setLengthMm(event.target.value)}
            placeholder="300"
            disabled={!canEdit || busy}
          />
        </label>
        <label>
          <span>Width (mm)</span>
          <input
            type="number"
            min={1}
            max={2000}
            value={widthMm}
            onChange={(event) => setWidthMm(event.target.value)}
            placeholder="200"
            disabled={!canEdit || busy}
          />
        </label>
        <label>
          <span>Height (mm)</span>
          <input
            type="number"
            min={1}
            max={2000}
            value={heightMm}
            onChange={(event) => setHeightMm(event.target.value)}
            placeholder="150"
            disabled={!canEdit || busy}
          />
        </label>
        <div className="warehouse-form-actions">
          <button type="submit" className="btn primary small" disabled={!canEdit || !pickingDone || busy}>
            {busy ? <Loader2 size={14} className="spin" /> : <Box size={14} />}
            {busy ? 'Saving…' : status === 'PACKED' ? 'Update Packing' : 'Save & Pack'}
          </button>
        </div>
      </form>
      <p className="warehouse-note">
        Packing moves the order to PACKED. You can correct the box until it is booked, then create the documents again.
      </p>
    </section>
  );
}
