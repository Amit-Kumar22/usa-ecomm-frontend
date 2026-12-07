'use client';

import React from 'react';
import { CalendarDays, Filter, Search, X } from 'lucide-react';
import { ISSUE_TYPE_LABELS } from '../../../lib/issues';
import type { IssueFilterValues, IssueType } from '../../../types/issue.types';

const ISSUE_TYPES: IssueType[] = ['DAMAGED', 'WRONG_ITEM', 'MISSING_ITEM'];

interface IssueFiltersProps {
  hasActiveFilters: boolean;
  loading: boolean;
  onChange: (values: IssueFilterValues) => void;
  onClear: () => void;
  onSubmit: () => void;
  values: IssueFilterValues;
}

export default function IssueFilters({
  hasActiveFilters,
  loading,
  onChange,
  onClear,
  onSubmit,
  values,
}: IssueFiltersProps) {
  return (
    <form
      className="issue-filter-bar"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="issue-filter-search">
        <span>Search</span>
        <div>
          <Search size={15} />
          <input
            type="search"
            value={values.search}
            onChange={(event) => onChange({ ...values, search: event.target.value })}
            placeholder="Order, issue ID, customer, product…"
            aria-label="Search issue reports"
          />
        </div>
      </label>

      <label className="issue-filter-field">
        <span>Issue type</span>
        <select
          value={values.type}
          onChange={(event) => onChange({ ...values, type: event.target.value as IssueType | '' })}
        >
          <option value="">All types</option>
          {ISSUE_TYPES.map((type) => (
            <option value={type} key={type}>{ISSUE_TYPE_LABELS[type]}</option>
          ))}
        </select>
      </label>

      <label className="issue-filter-field">
        <span>From date</span>
        <div className="issue-filter-date">
          <CalendarDays size={14} />
          <input
            type="date"
            value={values.from}
            max={values.to || undefined}
            onChange={(event) => onChange({ ...values, from: event.target.value })}
          />
        </div>
      </label>

      <label className="issue-filter-field">
        <span>To date</span>
        <div className="issue-filter-date">
          <CalendarDays size={14} />
          <input
            type="date"
            value={values.to}
            min={values.from || undefined}
            onChange={(event) => onChange({ ...values, to: event.target.value })}
          />
        </div>
      </label>

      <div className="issue-filter-actions">
        <button className="btn primary small" type="submit" disabled={loading}>
          <Filter size={14} /> Apply
        </button>
        <button
          className="btn ghost small"
          type="button"
          onClick={onClear}
          disabled={loading && !hasActiveFilters}
        >
          <X size={14} /> Clear
        </button>
      </div>
    </form>
  );
}
