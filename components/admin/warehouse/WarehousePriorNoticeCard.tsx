'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage } from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { WarehouseOrder } from '../../../types/warehouse.types';

interface WarehousePriorNoticeCardProps {
  order: WarehouseOrder;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

const CONFIRMATION_PATTERN = /^[A-Za-z0-9-]{6,32}$/;

export default function WarehousePriorNoticeCard({
  order,
  notify,
  onUpdated,
}: WarehousePriorNoticeCardProps) {
  const { accessToken } = useAuth();
  const shipment = order.shipment;
  const saved = shipment?.priorNoticeNumber ?? '';
  const [confirmationNumber, setConfirmationNumber] = useState(saved);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setConfirmationNumber(saved);
  }, [saved]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = confirmationNumber.trim();
    if (!value || !CONFIRMATION_PATTERN.test(value) || busy) return;
    setBusy(true);
    try {
      const updated = await warehouseService.savePriorNotice(order.orderId, {
        confirmationNumber: value,
      }, accessToken);
      onUpdated(updated);
      notify('success', 'FDA Prior Notice confirmation number saved.');
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not save the prior notice number.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><BellRing size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> FDA Prior Notice</h3>
        {saved && <span className="badge green"><CheckCircle2 size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} /> Saved</span>}
      </div>
      <p className="warehouse-note">
        Required before shipping this food parcel. Enter the confirmation number FDA issued for this parcel.
      </p>
      <form className="warehouse-inline-form" onSubmit={submit}>
        <label>
          <span>Confirmation number</span>
          <input
            value={confirmationNumber}
            onChange={(event) => setConfirmationNumber(event.target.value)}
            placeholder="FDA confirmation number"
            minLength={6}
            maxLength={32}
            pattern="[A-Za-z0-9-]{6,32}"
            disabled={busy}
          />
        </label>
        <button
          type="submit"
          className="btn primary small"
          disabled={busy || !CONFIRMATION_PATTERN.test(confirmationNumber.trim())}
        >
          {busy ? <Loader2 size={14} className="spin" /> : <BellRing size={14} />}
          {busy ? 'Saving…' : saved ? 'Update Number' : 'Save Number'}
        </button>
      </form>
      {saved && <p className="warehouse-note">Current number: <strong>{saved}</strong></p>}
    </section>
  );
}
