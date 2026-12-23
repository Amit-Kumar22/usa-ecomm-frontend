'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, MapPin, Radio, Truck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { safeTrackingUrl } from '../../../lib/orders';
import {
  errorMessage,
  formatTrackingTimestamp,
  latestShipmentEvent,
  localDateTimeValue,
  shipmentStatusLabel,
  shipmentStatusTone,
  sortShipmentEvents,
  TRACKING_STATUS_OPTIONS,
} from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { ShipmentEvent, TrackingStatus, WarehouseOrder } from '../../../types/warehouse.types';

interface WarehouseTrackingCardProps {
  order: WarehouseOrder;
  events: ShipmentEvent[];
  eventsLoading: boolean;
  eventsUnavailable: boolean;
  notify: (type: 'success' | 'error', message: string) => void;
  onUpdated: (order: WarehouseOrder) => void;
  onTrackingAdded: () => void;
}

const TRACKABLE_STATUSES = [
  'BOOKED',
  'SHIPPED',
  'IN_TRANSIT',
  'CUSTOMS_CLEARANCE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_ORIGIN',
];

export default function WarehouseTrackingCard({
  order,
  events,
  eventsLoading,
  eventsUnavailable,
  notify,
  onUpdated,
  onTrackingAdded,
}: WarehouseTrackingCardProps) {
  const { accessToken } = useAuth();
  const shipment = order.shipment;
  const canTrack = Boolean(
    shipment?.shipmentId
    && shipment.provider === 'MANUAL'
    && TRACKABLE_STATUSES.includes(shipment.status ?? ''),
  );
  const [status, setStatus] = useState<TrackingStatus>('IN_TRANSIT');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [occurredAt, setOccurredAt] = useState(localDateTimeValue());
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const latest = latestShipmentEvent(events);
    if (latest?.status) {
      const next = TRACKING_STATUS_OPTIONS.find((option) => option.value === latest.status);
      if (next) setStatus(next.value);
    }
  }, [events]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!shipment?.shipmentId || !canTrack || busy || !description.trim()) return;
    const when = occurredAt ? new Date(occurredAt) : null;
    if (!when || Number.isNaN(when.getTime())) {
      notify('error', 'Enter a valid tracking event date and time.');
      return;
    }
    setBusy(true);
    try {
      const currentOrder = await warehouseService.getOrder(order.orderId, accessToken);
      if (currentOrder.shipment?.shipmentId !== shipment.shipmentId) {
        onUpdated(currentOrder);
        setModalOpen(false);
        notify('error', 'The current open shipment changed. Details were refreshed; review the new shipment before adding tracking.');
        return;
      }

      const updated = await warehouseService.track(shipment.shipmentId, {
        description: description.trim(),
        ...(location.trim() ? { location: location.trim() } : {}),
        occurredAt: when.toISOString(),
        status,
      }, accessToken);
      let refreshed: WarehouseOrder;
      try {
        refreshed = await warehouseService.getOrder(order.orderId, accessToken);
      } catch {
        onUpdated(updated);
        setDescription('');
        setLocation('');
        setOccurredAt(localDateTimeValue());
        setModalOpen(false);
        notify('success', 'Tracking update saved, but shipment details could not be refreshed. Use Refresh to reload them.');
        onTrackingAdded();
        return;
      }
      onUpdated(refreshed);
      setDescription('');
      setLocation('');
      setOccurredAt(localDateTimeValue());
      setModalOpen(false);
      notify('success', 'Tracking update added to the shipment timeline.');
      onTrackingAdded();
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not add the tracking update.'));
    } finally {
      setBusy(false);
    }
  };

  const trackingUrl = safeTrackingUrl(shipment?.trackingUrl);
  const timeline = sortShipmentEvents(events);

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><Radio size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Tracking</h3>
        {shipment?.status && (
          <span className={`badge ${shipmentStatusTone(shipment.status)}`}>{shipmentStatusLabel(shipment.status)}</span>
        )}
      </div>

      <div className="warehouse-tracking-meta">
        <div>
          <span>Shipment ID</span>
          <strong>{shipment?.shipmentId || '—'}</strong>
        </div>
        <div>
          <span>Order Number</span>
          <strong>{order.orderNumber || '—'}</strong>
        </div>
        <div>
          <span><Truck size={13} /> Courier</span>
          <strong>{shipment?.carrier || shipment?.provider || 'Not booked'}</strong>
        </div>
        <div>
          <span>Tracking number</span>
          <strong>{shipment?.trackingNumber || '—'}</strong>
        </div>
        <div>
          <span>Tracking link</span>
          {trackingUrl ? (
            <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
              Open carrier tracking <ExternalLink size={11} />
            </a>
          ) : (
            <strong className="muted">Not provided</strong>
          )}
        </div>
      </div>

      {!canTrack && (
        <p className="warehouse-note">
          {shipment?.provider && shipment.provider !== 'MANUAL'
            ? 'This courier updates tracking automatically.'
            : 'Tracking updates can be added after the manual booking is saved.'}
        </p>
      )}

      {canTrack && (
        <button type="button" className="btn primary small" onClick={() => { setOccurredAt(localDateTimeValue()); setModalOpen(true); }} disabled={busy}>
          <Radio size={14} /> Update Tracking
        </button>
      )}

      <div className="warehouse-timeline-heading">
        <b>Shipment timeline</b>
        <span className="muted">{timeline.length} update{timeline.length === 1 ? '' : 's'}</span>
      </div>

      {eventsLoading ? (
        <p className="warehouse-empty-copy">Loading tracking history…</p>
      ) : timeline.length === 0 ? (
        <p className="warehouse-empty-copy">
          {eventsUnavailable
            ? 'Tracking history is not available for this account. Current shipment status is shown above.'
            : 'No tracking updates have been recorded yet.'}
        </p>
      ) : (
        <ol className="warehouse-timeline">
          {timeline.map((event, index) => (
            <li key={`${event.occurredAt || 'event'}-${index}`}>
              <span className="warehouse-timeline-dot" />
              <div>
                <strong>{event.description || shipmentStatusLabel(event.status)}</strong>
                <span className={`badge ${shipmentStatusTone(event.status)}`}>{shipmentStatusLabel(event.status)}</span>
                <small>
                  {formatTrackingTimestamp(event.occurredAt || '')}
                  {event.location ? <><MapPin size={10} /> {event.location}</> : null}
                </small>
              </div>
            </li>
          ))}
        </ol>
      )}

      {modalOpen && canTrack && (
        <div className="modal-backdrop" onClick={() => !busy && setModalOpen(false)} style={{ zIndex: 130 }}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="warehouse-tracking-modal-title"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submit}
            style={{ maxWidth: 520 }}
          >
            <h3 id="warehouse-tracking-modal-title">Update Shipment Tracking</h3>
            <p className="muted" style={{ marginBottom: 12 }}>
              Shipment {shipment?.shipmentId} · Order {order.orderNumber}
            </p>
            <label className="field">Tracking status *
              <select value={status} onChange={(event) => setStatus(event.target.value as TrackingStatus)} disabled={busy}>
                {TRACKING_STATUS_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="field">Location
              <input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={120} placeholder="New York, US" disabled={busy} />
            </label>
            <label className="field">Description *
              <textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={255} required placeholder="Arrived at the New York hub" disabled={busy} />
            </label>
            <label className="field">Event date and time *
              <input type="datetime-local" step="1" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} required disabled={busy} />
            </label>
            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn primary" disabled={busy || !description.trim() || !occurredAt}>
                {busy ? <Loader2 size={14} className="spin" /> : <Radio size={14} />}
                {busy ? 'Submitting…' : 'Submit Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
