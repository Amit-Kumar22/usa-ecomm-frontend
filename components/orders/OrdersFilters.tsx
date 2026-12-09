'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import {
  PAYMENT_STATUS_OPTIONS,
} from '../../lib/admin-orders';
import type {
  OrderFilterValues,
  OrderSortDirection,
  OrderSortField,
} from '../../types/admin-orders.types';

interface OrdersFiltersProps {
  values: OrderFilterValues;
  onChange: (values: OrderFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
  sortField: OrderSortField;
  sortDirection: OrderSortDirection;
  onSortFieldChange: (field: OrderSortField) => void;
  onSortDirectionChange: (direction: OrderSortDirection) => void;
}

export default function OrdersFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
}: OrdersFiltersProps) {
  const set = <K extends keyof OrderFilterValues>(key: K, value: OrderFilterValues[K]) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <form
      className="payment-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="filter-field">
        <label htmlFor="of-payment">Payment Status</label>
        <select id="of-payment" value={values.paymentStatus} onChange={(event) => set('paymentStatus', event.target.value)}>
          <option value="">All payment statuses</option>
          {PAYMENT_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="of-from">From Date</label>
        <input id="of-from" type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />
      </div>

      <div className="filter-field">
        <label htmlFor="of-to">To Date</label>
        <input id="of-to" type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />
      </div>

      <div className="filter-field">
        <label htmlFor="of-customer">Customer</label>
        <input
          id="of-customer"
          value={values.customer}
          maxLength={100}
          onChange={(event) => set('customer', event.target.value)}
          placeholder="Order number, customer email or name"
        />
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
