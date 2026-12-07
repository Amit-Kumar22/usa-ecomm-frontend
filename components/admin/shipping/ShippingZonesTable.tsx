'use client';

import React from 'react';
import {
  Eye,
  Pencil,
  SlidersHorizontal,
  Trash2,
  Truck,
} from 'lucide-react';
import StateChips from './StateChips';
import {
  formatMoney,
  ratesForService,
} from '../../../lib/shipping';
import type {
  ShippingServiceLevel,
  ShippingZone,
} from '../../../types/shipping.types';

const COLUMN_COUNT = 7;

interface ShippingZonesTableProps {
  zones: ShippingZone[];
  loading: boolean;
  onView: (zone: ShippingZone) => void;
  onEdit: (zone: ShippingZone) => void;
  onManageRates: (zone: ShippingZone, level: ShippingServiceLevel) => void;
  onDelete: (zone: ShippingZone) => void;
}

function RateSummary({
  zone,
  level,
}: {
  zone: ShippingZone;
  level: ShippingServiceLevel;
}) {
  const rates = ratesForService(zone, level);
  if (rates.length === 0) {
    return <span className="shipping-rate-unset">Not configured</span>;
  }
  return (
    <div className="shipping-rate-summary">
      <b>From {formatMoney(rates[0]?.price)}</b>
      <small>{rates.length} slab{rates.length === 1 ? '' : 's'}</small>
    </div>
  );
}

export default function ShippingZonesTable({
  zones,
  loading,
  onView,
  onEdit,
  onManageRates,
  onDelete,
}: ShippingZonesTableProps) {
  return (
    <div className="table-wrap shipping-table-wrap">
      <table className="data-table shipping-zones-table">
        <thead>
          <tr>
            <th>Zone Name</th>
            <th>Zone Code</th>
            <th>Assigned States</th>
            <th>Standard Rate</th>
            <th>Express Rate</th>
            <th>Status</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 6 }).map((_, row) => (
              <tr key={`shipping-zone-skeleton-${row}`}>
                {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                  <td key={column}>
                    <span
                      className="skeleton"
                      style={{
                        width: column === 2 ? 130 : column === 0 ? 150 : 60,
                        height: 11,
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))
          ) : zones.length === 0 ? (
            <tr>
              <td colSpan={COLUMN_COUNT}>
                <div className="payment-empty">
                  <span className="payment-empty-icon"><Truck size={22} /></span>
                  <b>No shipping zones found</b>
                  <span>Create a zone or adjust your search and status filters.</span>
                </div>
              </td>
            </tr>
          ) : (
            zones.map((zone) => {
              const hasRates = (zone.rates ?? []).length > 0;
              return (
                <tr key={zone.publicId}>
                  <td>
                    <div className="shipping-zone-name">
                      <strong>{zone.name || 'Unnamed zone'}</strong>
                      <span className="mono" title={zone.publicId}>{zone.publicId}</span>
                    </div>
                  </td>
                  <td><span className="shipping-zone-code">{zone.code}</span></td>
                  <td><StateChips states={zone.states ?? []} limit={4} /></td>
                  <td><RateSummary zone={zone} level="STANDARD" /></td>
                  <td><RateSummary zone={zone} level="EXPRESS" /></td>
                  <td>
                    <span className={`badge ${zone.active ? 'green' : 'gray'}`}>
                      {zone.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onView(zone)}
                        title="View zone details"
                        aria-label={`View ${zone.name}`}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEdit(zone)}
                        title="Edit zone"
                        aria-label={`Edit ${zone.name}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onManageRates(zone, 'STANDARD')}
                        title="Manage rates"
                        aria-label={`Manage rates for ${zone.name}`}
                      >
                        <SlidersHorizontal size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onDelete(zone)}
                        disabled={hasRates}
                        title={hasRates ? 'Remove all rates before deleting this zone' : 'Delete zone'}
                        aria-label={`Delete ${zone.name}`}
                      >
                        <Trash2 size={14} />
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
  );
}
