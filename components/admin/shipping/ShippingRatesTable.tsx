'use client';

import React from 'react';
import { Eye, SlidersHorizontal, Truck } from 'lucide-react';
import StateChips from './StateChips';
import {
  formatMoney,
  rateRange,
  SERVICE_LEVEL_SHORT_LABELS,
} from '../../../lib/shipping';
import type {
  ShippingServiceLevel,
  ShippingZone,
} from '../../../types/shipping.types';

interface ShippingRatesTableProps {
  zones: ShippingZone[];
  loading: boolean;
  onView: (zone: ShippingZone) => void;
  onManageRates: (zone: ShippingZone, level: ShippingServiceLevel) => void;
}

const COLUMN_COUNT = 6;

function RateCell({ zone, level }: { zone: ShippingZone; level: ShippingServiceLevel }) {
  const range = rateRange(zone, level);
  if (range.count === 0) {
    return <span className="shipping-rate-unset">No slabs configured</span>;
  }
  return (
    <div className="shipping-rate-summary">
      <b>
        {range.count === 1
          ? formatMoney(range.min)
          : `${formatMoney(range.min)} – ${formatMoney(range.max)}`}
      </b>
      <small>{range.count} slab{range.count === 1 ? '' : 's'}</small>
    </div>
  );
}

export default function ShippingRatesTable({
  zones,
  loading,
  onView,
  onManageRates,
}: ShippingRatesTableProps) {
  return (
    <div className="table-wrap shipping-table-wrap">
      <table className="data-table shipping-rates-table">
        <thead>
          <tr>
            <th>Zone</th>
            <th>Status</th>
            <th>Assigned States</th>
            <th>Standard Delivery</th>
            <th>Express Delivery</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 6 }).map((_, row) => (
              <tr key={`shipping-rate-skeleton-${row}`}>
                {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                  <td key={column}>
                    <span
                      className="skeleton"
                      style={{
                        width: column === 2 ? 130 : column === 0 ? 170 : 70,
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
                  <b>No shipping rates found</b>
                  <span>Create a zone first, then configure its delivery rates.</span>
                </div>
              </td>
            </tr>
          ) : zones.map((zone) => (
            <tr key={zone.publicId}>
              <td>
                <div className="shipping-zone-name">
                  <strong>{zone.name || 'Unnamed zone'}</strong>
                  <span className="mono">{zone.code}</span>
                </div>
              </td>
              <td>
                <span className={`badge ${zone.active ? 'green' : 'gray'}`}>
                  {zone.active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td><StateChips states={zone.states ?? []} limit={4} /></td>
              <td><RateCell zone={zone} level="STANDARD" /></td>
              <td><RateCell zone={zone} level="EXPRESS" /></td>
              <td>
                <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => onManageRates(zone, 'STANDARD')}
                    title={`Manage ${SERVICE_LEVEL_SHORT_LABELS.STANDARD} and ${SERVICE_LEVEL_SHORT_LABELS.EXPRESS} rates`}
                  >
                    <SlidersHorizontal size={14} /> Manage Rates
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onView(zone)}
                    title="View zone details"
                    aria-label={`View ${zone.name}`}
                  >
                    <Eye size={14} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
