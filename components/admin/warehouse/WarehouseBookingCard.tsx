'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Truck, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage } from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { WarehouseOrder } from '../../../types/warehouse.types';

interface WarehouseBookingCardProps {
  order: WarehouseOrder;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
}

const TRACKING_NUMBER_PATTERN = /^[A-Za-z0-9 -]{4,64}$/;
const TRACKING_URL_PATTERN = /^https:\/\/[^\s"<>]{4,500}$/;

export default function WarehouseBookingCard({ order, notify, onUpdated }: WarehouseBookingCardProps) {
  const { accessToken } = useAuth();
  const shipment = order.shipment;
  const booked = shipment?.status === 'BOOKED';
  const [provider, setProvider] = useState(shipment?.provider || 'MANUAL');
  const [carrier, setCarrier] = useState(shipment?.carrier ?? '');
  const [trackingNumber, setTrackingNumber] = useState(shipment?.trackingNumber ?? '');
  const [trackingUrl, setTrackingUrl] = useState(shipment?.trackingUrl ?? '');
  const [busy, setBusy] = useState<'book' | 'cancel' | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    setProvider(shipment?.provider || 'MANUAL');
    setCarrier(shipment?.carrier ?? '');
    setTrackingNumber(shipment?.trackingNumber ?? '');
    setTrackingUrl(shipment?.trackingUrl ?? '');
  }, [shipment?.provider, shipment?.carrier, shipment?.trackingNumber, shipment?.trackingUrl]);

  const trackingNumberValid = TRACKING_NUMBER_PATTERN.test(trackingNumber.trim());
  const trackingUrlValid = !trackingUrl.trim() || TRACKING_URL_PATTERN.test(trackingUrl.trim());
  const valid = Boolean(provider.trim() && carrier.trim() && trackingNumberValid && trackingUrlValid);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy('book');
    try {
      const updated = await warehouseService.book(order.orderId, {
        provider: provider.trim(),
        carrier: carrier.trim(),
        trackingNumber: trackingNumber.trim(),
        ...(trackingUrl.trim() ? { trackingUrl: trackingUrl.trim() } : {}),
      }, accessToken);
      onUpdated(updated);
      notify('success', booked ? 'Courier booking corrected.' : 'Courier booking saved.');
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not save the courier booking.'));
    } finally {
      setBusy(null);
    }
  };

  const cancelBooking = async () => {
    if (busy) return;
    setBusy('cancel');
    try {
      const updated = await warehouseService.cancelBooking(order.orderId, accessToken);
      onUpdated(updated);
      setConfirmCancel(false);
      notify('success', 'Courier booking cancelled. Cancel with the courier separately for manual bookings.');
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not cancel the courier booking.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><Truck size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Courier Booking</h3>
        <span className={`badge ${booked ? 'blue' : 'gray'}`}>{booked ? 'Booked' : 'Ready to book'}</span>
      </div>

      <form className="warehouse-form-grid" onSubmit={submit}>
        <label>
          <span>Provider</span>
          <select value={provider} onChange={(event) => setProvider(event.target.value)} disabled={busy !== null}>
            <option value="MANUAL">Manual courier booking</option>
          </select>
        </label>
        <label>
          <span>Carrier</span>
          <input
            value={carrier}
            onChange={(event) => setCarrier(event.target.value)}
            placeholder="DHL Express"
            maxLength={64}
            disabled={busy !== null}
          />
        </label>
        <label>
          <span>Tracking / air waybill</span>
          <input
            value={trackingNumber}
            onChange={(event) => setTrackingNumber(event.target.value)}
            placeholder="1234567890"
            maxLength={64}
            disabled={busy !== null}
          />
          {trackingNumber && !trackingNumberValid && <small>Use 4–64 letters, numbers, spaces or hyphens.</small>}
        </label>
        <label>
          <span>Tracking URL (optional)</span>
          <input
            type="url"
            value={trackingUrl}
            onChange={(event) => setTrackingUrl(event.target.value)}
            placeholder="https://carrier.example/track/1234567890"
            maxLength={500}
            disabled={busy !== null}
          />
          {trackingUrl && !trackingUrlValid && <small>Tracking URL must start with https://.</small>}
        </label>
        <div className="warehouse-form-actions">
          <button type="submit" className="btn primary small" disabled={!valid || busy !== null}>
            {busy === 'book' ? <Loader2 size={14} className="spin" /> : <Truck size={14} />}
            {busy === 'book' ? 'Saving…' : booked ? 'Update Booking' : 'Save Booking'}
          </button>
        </div>
      </form>

      <p className="warehouse-note">
        Use manual booking after arranging the courier yourself. You can correct the air waybill until the parcel is shipped.
      </p>

      {booked && (
        <div className="warehouse-danger-zone">
          {confirmCancel ? (
            <>
              <span>Cancel this courier booking before shipping?</span>
              <div>
                <button type="button" className="btn danger small" onClick={cancelBooking} disabled={busy !== null}>
                  {busy === 'cancel' ? <Loader2 size={14} className="spin" /> : <XCircle size={14} />}
                  {busy === 'cancel' ? 'Cancelling…' : 'Yes, cancel booking'}
                </button>
                <button type="button" className="btn ghost small" onClick={() => setConfirmCancel(false)} disabled={busy !== null}>
                  Keep booking
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn ghost small" onClick={() => setConfirmCancel(true)}>
              <XCircle size={14} /> Cancel Booking
            </button>
          )}
        </div>
      )}
    </section>
  );
}
