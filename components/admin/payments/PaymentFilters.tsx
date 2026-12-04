'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import type { PaymentStatusValue } from '../../../types/payment.types';

export interface PaymentFilterValues {
  status: PaymentStatusValue | '';
  from: string;
  to: string;
  orderNumber: string;
  paypalId: string;
}

export const EMPTY_PAYMENT_FILTERS: PaymentFilterValues = {
  status: '',
  from: '',
  to: '',
  orderNumber: '',
  paypalId: '',
};

export const PAYMENT_STATUS_OPTIONS: { value: PaymentStatusValue; label: string }[] = [
  { value: 'CREATED', label: 'Created' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'CAPTURED', label: 'Captured' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'PARTIALLY_REFUNDED', label: 'Partially Refunded' },
];

export const SORT_FIELD_OPTIONS = [
  { value: 'createdAt', label: 'Created At' },
  { value: 'updatedAt', label: 'Updated At' },
  { value: 'capturedAt', label: 'Captured At' },
  { value: 'amountMinor', label: 'Amount' },
];

interface PaymentFiltersProps {
  values: PaymentFilterValues;
  onChange: (values: PaymentFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
  sortField: string;
  sortOrder: 'ASC' | 'DESC';
  onSortFieldChange: (field: string) => void;
  onSortOrderChange: (order: 'ASC' | 'DESC') => void;
}

export default function PaymentFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
  sortField,
  sortOrder,
  onSortFieldChange,
  onSortOrderChange,
}: PaymentFiltersProps) {
  const set = (key: keyof PaymentFilterValues, value: string) => {
    onChange({ ...values, [key]: value } as PaymentFilterValues);
  };

  return (
    <form
      className="payment-filters"
      onSubmit={(e) => {
        e.preventDefault();
        onApply();
      }}
    >
      <div className="filter-field">
        <label htmlFor="pf-status">Payment Status</label>
        <select
          id="pf-status"
          value={values.status}
          onChange={(e) => set('status', e.target.value)}
        >
          <option value="">All statuses</option>
          {PAYMENT_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="pf-from">From Date</label>
        <input id="pf-from" type="date" value={values.from} onChange={(e) => set('from', e.target.value)} />
      </div>

      <div className="filter-field">
        <label htmlFor="pf-to">To Date</label>
        <input id="pf-to" type="date" value={values.to} onChange={(e) => set('to', e.target.value)} />
      </div>

      <div className="filter-field">
        <label htmlFor="pf-order">Order Number</label>
        <input
          id="pf-order"
          value={values.orderNumber}
          onChange={(e) => set('orderNumber', e.target.value)}
          placeholder="ORD-2026-000001"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="pf-paypal">PayPal ID</label>
        <input
          id="pf-paypal"
          value={values.paypalId}
          onChange={(e) => set('paypalId', e.target.value)}
          placeholder="Order or capture ID"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="pf-sort">Sort By</label>
        <select id="pf-sort" value={sortField} onChange={(e) => onSortFieldChange(e.target.value)}>
          {SORT_FIELD_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="pf-dir">Direction</label>
        <select id="pf-dir" value={sortOrder} onChange={(e) => onSortOrderChange(e.target.value as 'ASC' | 'DESC')}>
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
      </div>

      <div className="filter-actions">
        <button type="submit" className="btn primary small" disabled={loading}>
          <Filter size={14} /> Apply Filters
        </button>
        <button type="button" className="btn ghost small" onClick={onClear} disabled={loading}>
          <RotateCcw size={14} /> Clear All
        </button>
      </div>
    </form>
  );
}
