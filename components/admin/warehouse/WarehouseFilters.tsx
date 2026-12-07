'use client';

import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  ORDER_STATUS_OPTIONS,
  SERVICE_LEVEL_OPTIONS,
  SHIPMENT_STATUS_OPTIONS,
  serviceLevelLabel,
  shipmentStatusLabel,
  warehouseOrderStatusLabel,
} from '../../../lib/warehouse';
import type { WarehouseFilters } from '../../../types/warehouse.types';

interface WarehouseFiltersProps {
  values: WarehouseFilters;
  onChange: (values: WarehouseFilters) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
}

export default function WarehouseFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
}: WarehouseFiltersProps) {
  const set = <K extends keyof WarehouseFilters>(key: K, value: WarehouseFilters[K]) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <form
      className="warehouse-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <label className="warehouse-filter-search">
        <span>Order number</span>
        <div>
          <Search size={14} />
          <input
            type="search"
            value={values.search}
            onChange={(event) => set('search', event.target.value)}
            placeholder="ORD-2026-000001"
            maxLength={64}
          />
        </div>
      </label>

      <label className="warehouse-filter-field">
        <span>Order status</span>
        <select value={values.orderStatus} onChange={(event) => set('orderStatus', event.target.value)}>
          <option value="">All statuses</option>
          {ORDER_STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>{warehouseOrderStatusLabel(status)}</option>
          ))}
        </select>
      </label>

      <label className="warehouse-filter-field">
        <span>Shipment status</span>
        <select value={values.shipmentStatus} onChange={(event) => set('shipmentStatus', event.target.value)}>
          <option value="">All shipments</option>
          {SHIPMENT_STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>{shipmentStatusLabel(status)}</option>
          ))}
        </select>
      </label>

      <label className="warehouse-filter-field">
        <span>Service level</span>
        <select value={values.serviceLevel} onChange={(event) => set('serviceLevel', event.target.value)}>
          <option value="">All service levels</option>
          {SERVICE_LEVEL_OPTIONS.map((level) => (
            <option key={level} value={level}>{serviceLevelLabel(level)}</option>
          ))}
        </select>
      </label>

      <label className="warehouse-filter-field">
        <span>Paid from</span>
        <input type="date" value={values.from} max={values.to || undefined} onChange={(event) => set('from', event.target.value)} />
      </label>

      <label className="warehouse-filter-field">
        <span>Paid to</span>
        <input type="date" value={values.to} min={values.from || undefined} onChange={(event) => set('to', event.target.value)} />
      </label>

      <div className="warehouse-filter-actions">
        <button type="submit" className="btn primary small" disabled={loading}>
          <Filter size={14} /> Apply
        </button>
        <button type="button" className="btn ghost small" onClick={onClear} disabled={loading}>
          <RotateCcw size={14} /> Clear
        </button>
      </div>
    </form>
  );
}
