'use client';

import React, { useEffect } from 'react';
import {
  MapPinned,
  Pencil,
  RefreshCw,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import StateChips from './StateChips';
import { useShippingZoneDetail } from '../../../hooks/use-shipping-zones';
import {
  formatMoney,
  formatWeightGrams,
  ratesForService,
  SERVICE_LEVEL_LABELS,
  SERVICE_LEVEL_SHORT_LABELS,
} from '../../../lib/shipping';
import type {
  ShippingServiceLevel,
  ShippingZone,
} from '../../../types/shipping.types';

interface ShippingZoneDetailsDrawerProps {
  zoneId: string | null;
  refreshKey?: number;
  onClose: () => void;
  onEdit: (zone: ShippingZone) => void;
  onDelete: (zone: ShippingZone) => void;
  onManageRates: (zone: ShippingZone, level: ShippingServiceLevel) => void;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

function RateCard({
  zone,
  level,
  onEdit,
}: {
  zone: ShippingZone;
  level: ShippingServiceLevel;
  onEdit: () => void;
}) {
  const rates = ratesForService(zone, level);
  return (
    <section className="shipping-rate-card">
      <div className="shipping-rate-card-head">
        <span className={`shipping-rate-card-icon ${level === 'EXPRESS' ? 'is-express' : ''}`}>
          {level === 'STANDARD' ? <Truck size={17} /> : <MapPinned size={17} />}
        </span>
        <div>
          <h4>{SERVICE_LEVEL_LABELS[level]}</h4>
          <small>
            {rates.length === 0
              ? 'Not configured'
              : `${rates.length} weight slab${rates.length === 1 ? '' : 's'}`}
          </small>
        </div>
        <button type="button" className="btn ghost small" onClick={onEdit}>
          Edit Rates
        </button>
      </div>

      {rates.length === 0 ? (
        <div className="shipping-rate-card-empty">
          <b>No {SERVICE_LEVEL_SHORT_LABELS[level].toLowerCase()} rates</b>
          <span>Add weight slabs to offer this delivery service in the zone.</span>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table shipping-detail-rate-table">
            <thead>
              <tr>
                <th>Max Weight</th>
                <th>Shipping Price</th>
                <th>Currency</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate, index) => (
                <tr key={`${level}-${rate.upToWeightG}-${index}`}>
                  <td>{formatWeightGrams(rate.upToWeightG)}</td>
                  <td className="shipping-rate-amount">{formatMoney(rate.price)}</td>
                  <td><span className="badge gray">{rate.price?.currency || 'USD'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ShippingZoneDetailsDrawer({
  zoneId,
  refreshKey = 0,
  onClose,
  onEdit,
  onDelete,
  onManageRates,
}: ShippingZoneDetailsDrawerProps) {
  const { zone, error, reload } = useShippingZoneDetail(zoneId, refreshKey);

  useEffect(() => {
    if (!zoneId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoneId, onClose]);

  if (!zoneId) return null;

  const hasRates = Boolean(zone && (zone.rates ?? []).length > 0);

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer shipping-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Shipping zone details"
      >
        <header className="payment-drawer-head shipping-drawer-head">
          <div className="shipping-drawer-identity">
            <span className="shipping-drawer-icon" aria-hidden="true"><Truck size={22} /></span>
            <div className="shipping-drawer-title">
              <span className="payment-drawer-eyebrow">Shipping Zone</span>
              <h2>{zone?.name || 'Loading zone…'}</h2>
              <div className="shipping-drawer-meta">
                <span className="mono">{zone?.code || '—'}</span>
                {zone && (
                  <span className={`badge ${zone.active ? 'green' : 'gray'}`}>
                    {zone.active ? 'Active' : 'Inactive'}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {error && !zone ? (
            <div className="user-drawer-state">
              <p className="auth-error" style={{ textAlign: 'left' }}>{error}</p>
              <button type="button" className="btn ghost small" onClick={reload}>
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          ) : !zone ? (
            <div className="shipping-drawer-loading">
              <span className="skeleton" style={{ width: 180, height: 16 }} />
              <span className="skeleton" style={{ width: '100%', height: 96 }} />
              <span className="skeleton" style={{ width: '100%', height: 150 }} />
              <span className="skeleton" style={{ width: '100%', height: 150 }} />
            </div>
          ) : (
            <>
              {error && (
                <div className="shipping-inline-warning">
                  <span>{error}</span>
                  <button type="button" className="btn ghost small" onClick={reload}>
                    <RefreshCw size={13} /> Retry
                  </button>
                </div>
              )}

              <section className="payment-section">
                <h4><MapPinned size={15} /> Basic Information</h4>
                <div className="payment-kv">
                  <Field label="Zone Name">{zone.name}</Field>
                  <Field label="Zone Code"><span className="mono">{zone.code}</span></Field>
                  <Field label="Public ID" mono>{zone.publicId}</Field>
                  <Field label="Status">
                    <span className={`badge ${zone.active ? 'green' : 'gray'}`}>
                      {zone.active ? 'Active' : 'Inactive'}
                    </span>
                  </Field>
                  <Field label="Assigned States">{zone.states?.length ?? 0}</Field>
                  <Field label="Rate Slabs">{(zone.rates ?? []).length}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><MapPinned size={15} /> Assigned States</h4>
                <div className="shipping-drawer-states">
                  <StateChips states={zone.states ?? []} limit={0} />
                </div>
              </section>

              <div className="shipping-rate-cards">
                <RateCard
                  zone={zone}
                  level="STANDARD"
                  onEdit={() => onManageRates(zone, 'STANDARD')}
                />
                <RateCard
                  zone={zone}
                  level="EXPRESS"
                  onEdit={() => onManageRates(zone, 'EXPRESS')}
                />
              </div>
            </>
          )}
        </div>

        {zone && (
          <footer className="payment-drawer-foot">
            {hasRates && (
              <span className="payment-drawer-note">
                Remove all rate slabs before deleting this zone.
              </span>
            )}
            <button type="button" className="btn ghost" onClick={onClose}>Close</button>
            <button type="button" className="btn ghost" onClick={() => onEdit(zone)}>
              <Pencil size={15} /> Edit Zone
            </button>
            <button
              type="button"
              className="btn primary shipping-danger-btn"
              onClick={() => onDelete(zone)}
              disabled={hasRates}
              title={hasRates ? 'Remove all rates before deleting this zone' : 'Delete zone'}
            >
              <Trash2 size={15} /> Delete Zone
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
