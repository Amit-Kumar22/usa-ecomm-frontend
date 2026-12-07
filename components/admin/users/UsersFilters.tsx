'use client';

import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  USER_ROLE_OPTIONS,
  USER_SORT_OPTIONS,
  USER_STATUS_OPTIONS,
} from '../../../lib/admin-users';
import type {
  AdminUserRole,
  AdminUserSortField,
  AdminUserStatus,
  UserFilterValues,
  UserSortDirection,
} from '../../../types/admin-user.types';

interface UsersFiltersProps {
  values: UserFilterValues;
  onChange: (values: UserFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
  sortField: AdminUserSortField;
  sortDirection: UserSortDirection;
  onSortFieldChange: (field: AdminUserSortField) => void;
  onSortDirectionChange: (direction: UserSortDirection) => void;
}

export default function UsersFilters({
  values,
  onChange,
  onApply,
  onClear,
  loading,
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionChange,
}: UsersFiltersProps) {
  const set = <K extends keyof UserFilterValues>(key: K, value: UserFilterValues[K]) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <form
      className="payment-filters users-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="filter-field users-search-field">
        <label htmlFor="uf-search">Search</label>
        <div className="users-search">
          <Search size={14} aria-hidden="true" />
          <input
            id="uf-search"
            value={values.q}
            onChange={(event) => set('q', event.target.value)}
            placeholder="Name, email or phone"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="filter-field">
        <label htmlFor="uf-status">Status</label>
        <select
          id="uf-status"
          value={values.status}
          onChange={(event) => set('status', event.target.value as AdminUserStatus | '')}
        >
          <option value="">All statuses</option>
          {USER_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="uf-role">Role</label>
        <select
          id="uf-role"
          value={values.role}
          onChange={(event) => set('role', event.target.value as AdminUserRole | '')}
        >
          <option value="">All roles</option>
          {USER_ROLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="uf-sort">Sort By</label>
        <select
          id="uf-sort"
          value={sortField}
          onChange={(event) => onSortFieldChange(event.target.value as AdminUserSortField)}
        >
          {USER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="uf-direction">Direction</label>
        <select
          id="uf-direction"
          value={sortDirection}
          onChange={(event) => onSortDirectionChange(event.target.value as UserSortDirection)}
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
