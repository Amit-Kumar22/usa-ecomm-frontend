'use client';

import React, { useState } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import {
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

/** Sort fields GET /api/v1/admin/orders accepts. */
const SORT_FIELD_OPTIONS: { value: OrderSortField; label: string }[] = [
  { value: 'createdAt', label: 'Date placed' },
  { value: 'updatedAt', label: 'Last updated' },
  { value: 'totalMinor', label: 'Order total' },
  { value: 'orderNumber', label: 'Order number' },
];

/** The API takes country and state as two-letter codes (pattern ^[A-Z]{2}$), e.g. US and NJ. */
const CODE_PATTERN = /^[A-Z]{2}$/;

function validate(values: OrderFilterValues): Partial<Record<'country' | 'state' | 'to', string>> {
  const errors: Partial<Record<'country' | 'state' | 'to', string>> = {};
  const country = values.country.trim().toUpperCase();
  const state = values.state.trim().toUpperCase();
  if (country && !CODE_PATTERN.test(country)) errors.country = 'Use the 2-letter country code, e.g. US.';
  if (state && !CODE_PATTERN.test(state)) errors.state = 'Use the 2-letter state code, e.g. NJ or CA.';
  if (values.from && values.to && values.to < values.from) errors.to = 'The end date is before the start date.';
  return errors;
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
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});

  const set = <K extends keyof OrderFilterValues>(key: K, value: OrderFilterValues[K]) => {
    onChange({ ...values, [key]: value });
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <form
      className="payment-filters orders-filter-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const next = validate(values);
        setErrors(next);
        if (Object.values(next).some(Boolean)) return;
        onApply();
      }}
    >
      <div className="filter-field orders-filter-wide">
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
        <label htmlFor="of-number">Order number</label>
        <input
          id="of-number"
          value={values.orderNumber}
          maxLength={32}
          onChange={(event) => set('orderNumber', event.target.value)}
          placeholder="ORD-2026-000001"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="of-status">Order status</label>
        <select id="of-status" value={values.status} onChange={(event) => set('status', event.target.value)}>
          <option value="">All order statuses</option>
          {ORDER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="of-payment">Payment status</label>
        <select id="of-payment" value={values.paymentStatus} onChange={(event) => set('paymentStatus', event.target.value)}>
          <option value="">All payment statuses</option>
          {PAYMENT_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="of-from">From (UTC)</label>
        <input id="of-from" type="date" value={values.from} max={values.to || undefined} onChange={(event) => set('from', event.target.value)} />
      </div>

      <div className="filter-field">
        <label htmlFor="of-to">To (UTC)</label>
        <input
          id="of-to"
          type="date"
          value={values.to}
          min={values.from || undefined}
          onChange={(event) => set('to', event.target.value)}
          aria-invalid={Boolean(errors.to)}
          aria-describedby={errors.to ? 'of-to-error' : undefined}
        />
        {errors.to && <small className="orders-filter-error" id="of-to-error">{errors.to}</small>}
      </div>

      <div className="filter-field">
        <label htmlFor="of-country">Country</label>
        <input
          id="of-country"
          value={values.country}
          maxLength={2}
          onChange={(event) => set('country', event.target.value.toUpperCase())}
          placeholder="US"
          aria-invalid={Boolean(errors.country)}
          aria-describedby={errors.country ? 'of-country-error' : undefined}
        />
        {errors.country && <small className="orders-filter-error" id="of-country-error">{errors.country}</small>}
      </div>

      <div className="filter-field">
        <label htmlFor="of-state">State</label>
        <input
          id="of-state"
          value={values.state}
          maxLength={2}
          onChange={(event) => set('state', event.target.value.toUpperCase())}
          placeholder="NJ"
          aria-invalid={Boolean(errors.state)}
          aria-describedby={errors.state ? 'of-state-error' : undefined}
        />
        {errors.state && <small className="orders-filter-error" id="of-state-error">{errors.state}</small>}
      </div>

      <div className="filter-field">
        <label htmlFor="of-sort">Sort by</label>
        <div className="orders-filter-sort">
          {/* Sorting applies straight away; filters apply with the button. */}
          <select id="of-sort" value={sortField} onChange={(event) => onSortFieldChange(event.target.value as OrderSortField)} disabled={loading}>
            {SORT_FIELD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <select
            aria-label="Sort direction"
            value={sortDirection}
            onChange={(event) => onSortDirectionChange(event.target.value as OrderSortDirection)}
            disabled={loading}
          >
            <option value="DESC">{sortField === 'orderNumber' ? 'Z → A' : sortField === 'totalMinor' ? 'Highest first' : 'Newest first'}</option>
            <option value="ASC">{sortField === 'orderNumber' ? 'A → Z' : sortField === 'totalMinor' ? 'Lowest first' : 'Oldest first'}</option>
          </select>
        </div>
      </div>

      <label className="orders-filter-flag">
        <input
          type="checkbox"
          checked={values.flagged === 'true'}
          onChange={(event) => set('flagged', event.target.checked ? 'true' : '')}
        />
        Flagged for review only
      </label>

      <div className="filter-actions">
        <button type="submit" className="btn primary small" disabled={loading}>
          <Filter size={14} /> Apply filters
        </button>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            setErrors({});
            onClear();
          }}
          disabled={loading}
        >
          <RotateCcw size={14} /> Clear filters
        </button>
      </div>
    </form>
  );
}
