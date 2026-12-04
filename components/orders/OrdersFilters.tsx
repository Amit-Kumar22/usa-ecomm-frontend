'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import {
  ORDER_SORT_OPTIONS,
  ORDER_STATUS_OPTIONS,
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
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionChange,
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
        <label htmlFor="of-status">Order Status</label>
        <select id="of-status" value={values.status} onChange={(event) => set('status', event.target.value)}>
          <option value="">All statuses</option>
          {ORDER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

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
          placeholder="Name, email or phone"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="of-order">Order Number</label>
        <input
          id="of-order"
          value={values.orderNumber}
          maxLength={32}
          onChange={(event) => set('orderNumber', event.target.value)}
          placeholder="ORD-2026-000001"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="of-country">Country</label>
        <input
          id="of-country"
          value={values.country}
          maxLength={2}
          onChange={(event) => set('country', event.target.value.toUpperCase().slice(0, 2))}
          placeholder="US"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="of-state">State</label>
        <input
          id="of-state"
          value={values.state}
          maxLength={2}
          onChange={(event) => set('state', event.target.value.toUpperCase().slice(0, 2))}
          placeholder="NJ"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="of-flagged">Flagged</label>
        <select
          id="of-flagged"
          value={values.flagged}
          onChange={(event) => set('flagged', event.target.value as OrderFilterValues['flagged'])}
        >
          <option value="">All orders</option>
          <option value="true">Flagged only</option>
          <option value="false">Not flagged</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="of-sort">Sort By</label>
        <select
          id="of-sort"
          value={sortField}
          onChange={(event) => onSortFieldChange(event.target.value as OrderSortField)}
        >
          {ORDER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="of-direction">Direction</label>
        <select
          id="of-direction"
          value={sortDirection}
          onChange={(event) => onSortDirectionChange(event.target.value as OrderSortDirection)}
        >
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
