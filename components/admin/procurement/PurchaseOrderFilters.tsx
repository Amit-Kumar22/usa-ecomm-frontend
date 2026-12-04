'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import {
  PURCHASE_ORDER_SORT_OPTIONS,
  PURCHASE_ORDER_STATUS_OPTIONS,
} from '../../../lib/procurement';
import type { SupplierOption } from '../../../hooks/use-admin-suppliers';
import type {
  PurchaseOrderFilterValues,
  PurchaseOrderSortField,
  SortDirection,
} from '../../../types/procurement.types';

interface PurchaseOrderFiltersProps {
  values: PurchaseOrderFilterValues;
  onChange: (values: PurchaseOrderFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
  suppliers: SupplierOption[];
  suppliersLoading?: boolean;
  sortField: PurchaseOrderSortField;
  sortDirection: SortDirection;
  onSortFieldChange: (field: PurchaseOrderSortField) => void;
  onSortDirectionChange: (direction: SortDirection) => void;
}

export default function PurchaseOrderFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
  suppliers,
  suppliersLoading,
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionChange,
}: PurchaseOrderFiltersProps) {
  const set = <K extends keyof PurchaseOrderFilterValues>(
    key: K,
    value: PurchaseOrderFilterValues[K],
  ) => onChange({ ...values, [key]: value });

  return (
    <form
      className="payment-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="filter-field">
        <label htmlFor="po-q">PO Number</label>
        <input
          id="po-q"
          value={values.q}
          maxLength={32}
          onChange={(event) => set('q', event.target.value)}
          placeholder="PO-2026-000001"
        />
      </div>

      <div className="filter-field">
        <label htmlFor="po-supplier">Supplier</label>
        <select
          id="po-supplier"
          value={values.supplierId}
          onChange={(event) => set('supplierId', event.target.value)}
          disabled={suppliersLoading}
        >
          <option value="">All suppliers</option>
          {suppliers.map((supplier) => (
            <option key={supplier.value} value={supplier.value}>
              {supplier.label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="po-status">Status</label>
        <select
          id="po-status"
          value={values.status}
          onChange={(event) => set('status', event.target.value as PurchaseOrderFilterValues['status'])}
        >
          <option value="">All statuses</option>
          {PURCHASE_ORDER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="po-sort">Sort By</label>
        <select
          id="po-sort"
          value={sortField}
          onChange={(event) => onSortFieldChange(event.target.value as PurchaseOrderSortField)}
        >
          {PURCHASE_ORDER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="po-direction">Direction</label>
        <select
          id="po-direction"
          value={sortDirection}
          onChange={(event) => onSortDirectionChange(event.target.value as SortDirection)}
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
