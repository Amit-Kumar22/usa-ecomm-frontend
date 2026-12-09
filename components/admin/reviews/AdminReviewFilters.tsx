'use client';

import React from 'react';
import { Filter, Search, X } from 'lucide-react';
import type { AdminReviewQuery } from '../../../types/review.types';

export interface AdminReviewFilterValues {
  search: string;
  status: NonNullable<AdminReviewQuery['status']>;
  productId: string;
  rating: NonNullable<AdminReviewQuery['rating']>;
}

interface AdminReviewFiltersProps {
  values: AdminReviewFilterValues;
  onChange: (values: AdminReviewFilterValues) => void;
  onSubmit: () => void;
  onClear: () => void;
  loading: boolean;
  hasActiveFilters: boolean;
}

export default function AdminReviewFilters({
  values,
  onChange,
  onSubmit,
  onClear,
  loading,
  hasActiveFilters,
}: AdminReviewFiltersProps) {
  return (
    <form
      className="admin-review-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="admin-review-search">
        <span>Search current page</span>
        <div>
          <Search size={14} />
          <input
            type="search"
            value={values.search}
            onChange={(event) => onChange({ ...values, search: event.target.value })}
            placeholder="Review, customer, product or order"
            aria-label="Search current review page"
          />
        </div>
      </label>

      <label>
        <span>Status</span>
        <select
          value={values.status}
          onChange={(event) => onChange({
            ...values,
            status: event.target.value as AdminReviewFilterValues['status'],
          })}
        >
          <option value="">All Reviews</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </label>

      <label>
        <span>Product ID</span>
        <input
          value={values.productId}
          onChange={(event) => onChange({ ...values, productId: event.target.value })}
          placeholder="Exact product public ID"
        />
      </label>

      <label>
        <span>Star rating</span>
        <select
          value={values.rating}
          onChange={(event) => onChange({
            ...values,
            rating: event.target.value ? Number(event.target.value) : '',
          })}
        >
          <option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((rating) => (
            <option value={rating} key={rating}>{rating} star{rating === 1 ? '' : 's'}</option>
          ))}
        </select>
      </label>

      <div className="admin-review-filter-actions">
        <button className="btn primary small" type="submit" disabled={loading}>
          <Filter size={13} /> Apply
        </button>
        <button className="btn ghost small" type="button" onClick={onClear} disabled={loading && !hasActiveFilters}>
          <X size={13} /> Clear
        </button>
      </div>
      <small className="admin-review-search-note">Search only filters the currently loaded page; other filters use the review API.</small>
    </form>
  );
}
